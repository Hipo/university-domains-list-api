University Domains and Names API
=================================



### An API and JSON list contains domains, names and countries of most of the universities of the world.


Provides a search endpoint you can search for an autocomplete for university name or/and filter by country.

Feel free to update the list from [university-domains-list](https://github.com/hipo/university-domains-list)



## SEARCH FROM OUR PUBLIC API
-----------------

    http://universities.hipolabs.com
    
    http://universities.hipolabs.com/search?name=middle
    
    http://universities.hipolabs.com/search?name=middle&country=turkey
    

## API Search Endpoint

### Request
    /search?name=Middle


### Response
    [
    {
    web_page: "http://www.meu.edu.jo/",
    country: "Jordan",
    domain: "meu.edu.jo",
    name: "Middle East University"
    },
    {
    web_page: "http://www.odtu.edu.tr/",
    country: "Turkey",
    domain: "odtu.edu.tr",
    name: "Middle East Technical University"
    },
    {
    web_page: "http://www.mtsu.edu/",
    country: "USA",
    domain: "mtsu.edu",
    name: "Middle Tennessee State University"
    },
    {
    web_page: "http://www.mga.edu/",
    country: "USA",
    domain: "mga.edu",
    name: "Middle Georgia State College"
    },
    {
    web_page: "http://www.mdx.ac.uk/",
    country: "United Kingdom",
    domain: "mdx.ac.uk",
    name: "Middlesex University"
    },
    {
    web_page: "http://www.middlebury.edu/",
    country: "USA",
    domain: "middlebury.edu",
    name: "Middlebury College"
    }
    ]

### Request
    /search?name=Middle&country=Turkey


### Response
    [
    {
    web_page: "http://www.odtu.edu.tr/",
    country: "Turkey",
    domain: "odtu.edu.tr",
    name: "Middle East Technical University"
    }
    ]

## Pagination
To paginate requests, we can use the limit and offset parameters. This allows to fetch limited data.

### Request
    /search?name=Middle&limit=1

### Response
    [
    {
    web_page: "http://www.meu.edu.jo/",
    country: "Jordan",
    domain: "meu.edu.jo",
    name: "Middle East University"
    }
    ]

### Request
    /search?name=Middle&offset=1&limit=1

### Response
    [
    {
    web_page: "http://www.odtu.edu.tr/",
    country: "Turkey",
    domain: "odtu.edu.tr",
    name: "Middle East Technical University"
    }
    ]

## Searching
| Parameter | Matches |
| --- | --- |
| `name` | Start of the university's name, or of any word in it |
| `name_contains` | Text anywhere in the name that starts at the beginning of a word |
| `country` | Exact country name, ignoring case |
| `domain` | Exact domain |
| `limit`, `offset` | Pagination |

`name` and `name_contains` can each be combined with `country`. Results for `name` are in alphabetical order of the matching text.

## Dataset updates
The hosted API is republished automatically when the [list](https://github.com/hipo/university-domains-list) changes. The old `/update` endpoint still answers, but does nothing.

## Run the Project
The API is a [Cloudflare Worker](https://developers.cloudflare.com/workers/) with the list bundled into it. You need Node.js 22 or newer.

- Clone the project
`git clone https://github.com/Hipo/university-domains-list-api.git`
- Install the dependencies
`npm install`
- Download the latest list
`npm run data`
- Run the tests
`npm test`
- Start a local server
`npm run dev`

To host your own copy, run `npm run deploy` with your own Cloudflare account.

### Python version
`app.py` is the original Flask server. To run it instead, install the requirements with `pip install -r requirements.txt`, then run `python app.py`. It only picks up list changes when `/update` is called.


## Contribution
Please contribute to this list! We need your support to keep this list up-to-date.
Do not hesitate to fix any wrong data. It is extremely easy. Just open a PR, or create an issue. 


### Created and maintained by [Hipo](http://www.hipolabs.com)
