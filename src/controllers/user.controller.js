import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

export const createUser = async (req, res) => {
  try {
    const { name, balance } = req.body;

    const user = await prisma.user.create({
      data: {
        name,
        wallet: {
          create: { balance: balance || 0 },
        },
      },
      include: {
        wallet: true,
      },
    });

    res.status(201).json(user);
  } catch (err) {
    res
      .status(500)
      .json({ error: "Failed to create user", detail: err.message });
  }
};

export const getAllUsers = async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        wallet: true,
        transactions: true,
      },
    });
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await prisma.user.findUnique({
      where: { id: parseInt(id) },
      include: {
        wallet: true,
        transactions: true,
      },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    res.json(user);
  } catch (err) {
    res
      .status(500)
      .json({ error: "Failed to fetch user", detail: err.message });
  }
};

export const updateWalletBalance = async (req, res) => {
  try {
    const { id } = req.params;
    const { amount, operation } = req.body; // operation: 'add', 'subtract', 'set'

    // First, check if user exists
    const user = await prisma.user.findUnique({
      where: { id: parseInt(id) },
      include: { wallet: true },
    });

    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }

    if (!user.wallet) {
      return res.status(404).json({ error: "User wallet not found" });
    }

    let newBalance;
    const currentBalance = user.wallet.balance;

    switch (operation) {
      case "add":
        newBalance = currentBalance + amount;
        break;
      case "subtract":
        newBalance = currentBalance - amount;
        if (newBalance < 0) {
          return res.status(400).json({ error: "Insufficient balance" });
        }
        break;
      case "set":
        newBalance = amount;
        break;
      default:
        return res
          .status(400)
          .json({ error: "Invalid operation. Use: add, subtract, or set" });
    }

    // Update wallet balance
    const updatedWallet = await prisma.wallet.update({
      where: { userId: parseInt(id) },
      data: { balance: newBalance },
      include: {
        user: true,
      },
    });

    res.json({
      message: "Wallet balance updated successfully",
      wallet: updatedWallet,
      previousBalance: currentBalance,
      newBalance: newBalance,
      operation: operation,
      amount: amount,
    });
  } catch (err) {
    res
      .status(500)
      .json({ error: "Failed to update wallet balance", detail: err.message });
  }
};

export const getWalletBalance = async (req, res) => {
  try {
    const { id } = req.params;

    const wallet = await prisma.wallet.findUnique({
      where: { userId: parseInt(id) },
      include: {
        user: {
          select: { id: true, name: true },
        },
      },
    });

    if (!wallet) {
      return res.status(404).json({ error: "Wallet not found for this user" });
    }

    res.json(wallet);
  } catch (err) {
    res
      .status(500)
      .json({ error: "Failed to fetch wallet balance", detail: err.message });
  }
};
