import { PrismaClient } from '@prisma/client';
import { handlePurchase } from '../services/purchase.service.js';

const prisma = new PrismaClient();

export const createProduct = async (req, res) => {
  try {
    const { name, quantity, price, storeId } = req.body;
    const product = await prisma.product.create({
      data: { name, quantity, price, storeId }
    });
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: 'Failed to create product', detail: err.message });
  }
};

export const getAllProducts = async (req, res) => {
  try {
    const products = await prisma.product.findMany({
      include: {
        store: true
      }
    });
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch products' });
  }
};

export const buyProduct = async (req, res) => {
  try {
    const { userId, productId, quantity } = req.body;
    const result = await handlePurchase(userId, productId, quantity);
    res.status(result.success ? 200 : 400).json(result);
  } catch (err) {
    res.status(500).json({ error: 'Purchase failed', detail: err.message });
  }
};
