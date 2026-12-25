import { defineEventHandler } from "h3";
import { getCatalog } from "../utils/catalog";

export default defineEventHandler((event) => getCatalog(event));
