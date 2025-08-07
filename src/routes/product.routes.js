import express from 'express';
import {
  createProduct,
  getAllProducts,
  buyProduct
} from '../controllers/product.controller.js';

const router = express.Router();
router.post('/', createProduct);
router.get('/', getAllProducts);
router.post('/buy', buyProduct);

export default router;
