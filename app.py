import json
import os
from collections import defaultdict
from flask import Flask, request, jsonify
from flask_cors import CORS
from pytrie import Trie
import uuid
import requests
import time
import re
from functools import wraps

app = Flask(__name__)

# Enable CORS for all routes - essential for Railway deployment
CORS(app, resources={
    r"/*": {
        "origins": "*",
        "methods": ["GET", "POST", "OPTIONS"],
        "allow_headers": ["Content-Type", "Authorization"]
    }
})

data = list()
country_index = defaultdict(list)
name_index = dict()
domain_index = defaultdict(list)
prefix_tree = None

# Time to wait before allowing an update to our dataset. 86400 seconds = 24 hours
UPDATE_WAIT_TIME = 86400

data_loaded = False
last_updated = 0

def require_data(f):
    """Decorator to ensure data is loaded before endpoint execution"""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if not data_loaded:
            load_data()
        return f(*args, **kwargs)
    return decorated_function

def load_data():
    """Load university data from GitHub and build indexes"""
    global data_loaded, prefix_tree, data, country_index, name_index, domain_index, last_updated
    
    try:
        print("Loading university data...")
        response = requests.get(
            "https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json",
            timeout=30
        )
        response.raise_for_status()
        data = response.json()
        
        # Clear existing indexes
        country_index.clear()
        name_index.clear()
        domain_index.clear()
        
        # Build indexes
        for i in data:
            country_index[i["country"].lower()].append(i)
            name_index[i['name'].lower()] = i
            
            for domain in i["domains"]:
                domain_index[domain].append(i)
            
            # Index word parts for better search
            splitted = i['name'].split(" ")
            if len(splitted) > 1:
                for splitted_name in splitted[1:]:
                    name_index[splitted_name.lower() + str(uuid.uuid1())] = i
        
        prefix_tree = Trie(**name_index)
        data_loaded = True
        last_updated = time.time()
        print(f"Successfully loaded {len(data)} universities")
        
    except Exception as e:
        print(f"Error loading data: {e}")
        data_loaded = False
        raise

@app.route("/search")
@require_data
def search():
    """
    Search universities by name, country, domain
    
    Query parameters:
    - name: Exact prefix match for university name
    - name_contains: Partial match for university name
    - country: Filter by country name
    - domain: Filter by domain
    - limit: Maximum number of results
    - offset: Number of results to skip
    """
    country = request.args.get('country')
    name = request.args.get('name')
    name_contains = request.args.get('name_contains')
    domain = request.args.get("domain")
    limit = request.args.get('limit')
    offset = request.args.get('offset')
    
    filtered = data

    # Apply filters
    if name and country:
        name = name.lower()
        country = country.lower()
        name_filtered = prefix_tree.values(prefix=name)
        filtered = [uni for uni in name_filtered if uni['country'].lower() == country]
    elif name_contains and country:
        country = country.lower()
        regex = re.compile(r'\b{0}'.format(re.escape(name_contains.lower())))
        name_filtered = [uni for uni in data if regex.search(uni['name'].lower())]
        filtered = [uni for uni in name_filtered if uni['country'].lower() == country]
    elif name_contains:
        regex = re.compile(r'\b{0}'.format(re.escape(name_contains.lower())))
        filtered = [uni for uni in data if regex.search(uni['name'].lower())]
    elif name:
        name = name.lower()
        filtered = prefix_tree.values(prefix=name)
    elif country:
        country = country.lower()
        filtered = country_index.get(country, [])
    elif domain:
        filtered = domain_index.get(domain, [])

    # Apply pagination
    if offset:
        try:
            offset = int(offset)
            if offset > len(filtered):
                filtered = []
            else:
                filtered = filtered[offset:]
        except ValueError:
            return jsonify({"error": "Invalid offset parameter"}), 400
    
    if limit:
        try:
            limit = int(limit)
            filtered = filtered[:limit]
        except ValueError:
            return jsonify({"error": "Invalid limit parameter"}), 400
    
    return jsonify(filtered)

@app.route('/update')
def update():
    """
    Force update of university dataset
    Rate limited to once per 24 hours
    """
    global last_updated

    if (time.time() >= last_updated + UPDATE_WAIT_TIME):
        try:
            load_data()
            response = {
                'status': 'success', 
                'message': 'Dataset updated!',
                'universities_count': len(data)
            }
        except Exception as e:
            response = {
                'status': 'error', 
                'message': f'Failed to update dataset: {str(e)}'
            }
            return jsonify(response), 500
    else:
        time_remaining = int((last_updated + UPDATE_WAIT_TIME) - time.time())
        response = {
            'status': 'error', 
            'message': f'Dataset was updated recently. Try again in {time_remaining} seconds.'
        }
        return jsonify(response), 429

    return jsonify(response)

@app.route('/health')
def health():
    """Health check endpoint for Railway"""
    return jsonify({
        'status': 'healthy',
        'data_loaded': data_loaded,
        'universities_count': len(data) if data_loaded else 0,
        'last_updated': last_updated
    })

@app.route('/')
@require_data
def index():
    """API documentation and information"""
    base_url = request.url_root.rstrip('/')
    
    response_data = {
        'name': 'University Domains and Names API',
        'version': '2.0',
        'author': {
            'name': 'hipo',
            'website': 'http://hipolabs.com'
        },
        'github': 'https://github.com/Hipo/university-domains-list',
        'endpoints': {
            'search': f'{base_url}/search',
            'update': f'{base_url}/update',
            'health': f'{base_url}/health'
        },
        'examples': [
            f'{base_url}/search?name=middle',
            f'{base_url}/search?name=middle&country=turkey',
            f'{base_url}/search?name_contains=tech&limit=10',
            f'{base_url}/search?country=usa&offset=10&limit=5'
        ],
        'parameters': {
            'name': 'Prefix match for university name',
            'name_contains': 'Partial match for university name',
            'country': 'Filter by country',
            'domain': 'Filter by domain',
            'limit': 'Maximum results to return',
            'offset': 'Number of results to skip'
        },
        'universities_count': len(data)
    }
    return jsonify(response_data)

# Error handlers
@app.errorhandler(404)
def not_found(error):
    return jsonify({'error': 'Endpoint not found'}), 404

@app.errorhandler(500)
def internal_error(error):
    return jsonify({'error': 'Internal server error'}), 500

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    # Load data on startup
    load_data()
    # Railway provides PORT env variable
    app.run(host="0.0.0.0", port=port, debug=False)