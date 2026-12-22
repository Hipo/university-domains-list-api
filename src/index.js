import universities from "../data/universities.json";
import { version } from "../data/version.json";
import { createHandler } from "./handler.js";

export default { fetch: createHandler(universities, version) };
