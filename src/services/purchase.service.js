import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Constants for better maintainability
const TRANSACTION_STATUS = {
  SUCCESS: "success",
  FAILED: "failed",
};

const ERROR_MESSAGES = {
  USER_NOT_FOUND: "User not found",
  PRODUCT_NOT_FOUND: "Product not found",
  INSUFFICIENT_STOCK: "Product out of stock",
  INSUFFICIENT_BALANCE: "Insufficient balance",
  INVALID_QUANTITY: "Invalid quantity specified",
};

/**
 * Validates purchase input parameters
 */
const validatePurchaseInput = (userId, productId, quantity) => {
  const errors = [];

  if (!userId || !Number.isInteger(userId) || userId <= 0) {
    errors.push("Valid user ID is required");
  }

  if (!productId || !Number.isInteger(productId) || productId <= 0) {
    errors.push("Valid product ID is required");
  }

  if (!quantity || !Number.isInteger(quantity) || quantity <= 0) {
    errors.push("Quantity must be a positive integer");
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Creates a failed transaction record
 */
const createFailedTransaction = async (
  tx,
  userId,
  productId,
  quantity,
  total,
  message
) => {
  return await tx.transaction.create({
    data: {
      userId,
      productId,
      quantity,
      total,
      status: TRANSACTION_STATUS.FAILED,
      message,
    },
  });
};

/**
 * Handles product purchase with improved efficiency and error handling
 */
export const handlePurchase = async (userId, productId, quantity) => {
  // Input validation
  const validation = validatePurchaseInput(userId, productId, quantity);
  if (!validation.isValid) {
    return {
      success: false,
      message: validation.errors.join(", "),
      errors: validation.errors,
    };
  }

  return await prisma.$transaction(async (tx) => {
    try {
      // Fetch user and product in parallel for better performance
      const [user, product] = await Promise.all([
        tx.user.findUnique({
          where: { id: userId },
          include: { wallet: true },
        }),
        tx.product.findUnique({
          where: { id: productId },
          include: { store: { select: { name: true } } },
        }),
      ]);

      // Check if entities exist
      if (!user) {
        await createFailedTransaction(
          tx,
          userId,
          productId,
          quantity,
          0,
          ERROR_MESSAGES.USER_NOT_FOUND
        );
        return {
          success: false,
          message: ERROR_MESSAGES.USER_NOT_FOUND,
        };
      }

      if (!product) {
        await createFailedTransaction(
          tx,
          userId,
          productId,
          quantity,
          0,
          ERROR_MESSAGES.PRODUCT_NOT_FOUND
        );
        return {
          success: false,
          message: ERROR_MESSAGES.PRODUCT_NOT_FOUND,
        };
      }

      // Validate wallet exists
      if (!user.wallet) {
        await createFailedTransaction(
          tx,
          userId,
          productId,
          quantity,
          0,
          "User wallet not found"
        );
        return {
          success: false,
          message: "User wallet not found",
        };
      }

      // Check stock availability
      if (product.quantity < quantity) {
        await createFailedTransaction(
          tx,
          userId,
          productId,
          quantity,
          0,
          ERROR_MESSAGES.INSUFFICIENT_STOCK
        );
        return {
          success: false,
          message: ERROR_MESSAGES.INSUFFICIENT_STOCK,
          availableStock: product.quantity,
          requestedQuantity: quantity,
        };
      }

      // Calculate total with precision handling
      const totalPrice = Math.round(quantity * product.price * 100) / 100;

      // Check wallet balance
      if (user.wallet.balance < totalPrice) {
        await createFailedTransaction(
          tx,
          userId,
          productId,
          quantity,
          totalPrice,
          ERROR_MESSAGES.INSUFFICIENT_BALANCE
        );
        return {
          success: false,
          message: ERROR_MESSAGES.INSUFFICIENT_BALANCE,
          required: totalPrice,
          available: user.wallet.balance,
          shortfall: totalPrice - user.wallet.balance,
        };
      }

      // Execute all updates in parallel for better performance
      const [updatedProduct, updatedWallet, transaction] = await Promise.all([
        // Update product stock
        tx.product.update({
          where: { id: productId },
          data: { quantity: product.quantity - quantity },
        }),

        // Update wallet balance
        tx.wallet.update({
          where: { id: user.wallet.id },
          data: {
            balance: Math.round((user.wallet.balance - totalPrice) * 100) / 100,
          },
        }),

        // Create success transaction
        tx.transaction.create({
          data: {
            userId,
            productId,
            quantity,
            total: totalPrice,
            status: TRANSACTION_STATUS.SUCCESS,
            message: "Purchase completed successfully",
          },
          include: {
            user: { select: { id: true, name: true } },
            product: { select: { id: true, name: true, price: true } },
          },
        }),
      ]);

      return {
        success: true,
        message: "Purchase completed successfully",
        transaction,
        purchaseDetails: {
          productName: product.name,
          storeName: product.store?.name,
          unitPrice: product.price,
          quantity,
          totalPrice,
          remainingStock: updatedProduct.quantity,
          newWalletBalance: updatedWallet.balance,
        },
      };
    } catch (error) {
      // Log the error for debugging
      console.error("Purchase transaction error:", error);

      // Try to create a failed transaction record
      try {
        await createFailedTransaction(
          tx,
          userId,
          productId,
          quantity,
          0,
          `System error: ${error.message}`
        );
      } catch (logError) {
        console.error("Failed to log transaction error:", logError);
      }

      return {
        success: false,
        message: "Purchase failed due to system error",
        error:
          process.env.NODE_ENV === "development"
            ? error.message
            : "Internal server error",
      };
    }
  });
};


