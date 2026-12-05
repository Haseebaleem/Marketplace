import type { RequestHandler } from "express";
import * as cart from "../services/cart.service.js";
import { currentUser, param } from "../utils/http.js";

export const getCart: RequestHandler = async (req, res) => {
  res.json({ cart: await cart.getCart(currentUser(req).id) });
};

export const addItem: RequestHandler = async (req, res) => {
  const view = await cart.addToCart(currentUser(req).id, req.body.productId, req.body.quantity);
  res.status(201).json({ cart: view });
};

export const updateItem: RequestHandler = async (req, res) => {
  const view = await cart.updateCartItem(
    currentUser(req).id,
    param(req, "productId"),
    req.body.quantity,
  );
  res.json({ cart: view });
};

export const removeItem: RequestHandler = async (req, res) => {
  res.json({ cart: await cart.removeCartItem(currentUser(req).id, param(req, "productId")) });
};

export const clearCart: RequestHandler = async (req, res) => {
  res.json({ cart: await cart.clearCart(currentUser(req).id) });
};
