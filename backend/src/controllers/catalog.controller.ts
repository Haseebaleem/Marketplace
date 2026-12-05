import type { RequestHandler } from "express";
import { productListQuerySchema } from "@marketplace/shared";
import * as catalog from "../services/catalog.service.js";
import { getCategoryTree } from "../services/category.service.js";
import { param } from "../utils/http.js";

/** Public storefront: no auth. */
export const listCategories: RequestHandler = async (_req, res) => {
  res.json({ categories: await getCategoryTree() });
};

export const listProducts: RequestHandler = async (req, res) => {
  const query = productListQuerySchema.parse(req.query);
  res.json(await catalog.listPublicProducts(query));
};

export const getProduct: RequestHandler = async (req, res) => {
  const product = await catalog.getPublicProductBySlug(param(req, "slug"));
  res.json({ product });
};

export const relatedProducts: RequestHandler = async (req, res) => {
  const product = await catalog.getPublicProductBySlug(param(req, "slug"));
  const related = await catalog.relatedProducts(product.id, product.category.id);
  res.json({ products: related });
};

export const getStore: RequestHandler = async (req, res) => {
  const store = await catalog.getPublicStore(param(req, "slug"));
  const query = productListQuerySchema.parse({ ...req.query, store: store.storeSlug });
  const products = await catalog.listPublicProducts(query);
  res.json({ store, products });
};
