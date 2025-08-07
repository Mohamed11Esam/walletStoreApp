import express from "express";
import {
  createUser,
  getAllUsers,
  getUserById,
  updateWalletBalance,
  getWalletBalance,
} from "../controllers/user.controller.js";

const router = express.Router();

router.post("/", createUser); 
router.get("/", getAllUsers);
router.get("/:id", getUserById); 
router.get("/:id/wallet", getWalletBalance); 
router.put("/:id/wallet", updateWalletBalance); 

export default router;
