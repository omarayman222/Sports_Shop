const mongoose = require('mongoose');

const CouponSchema = new mongoose.Schema({
  code: { type: String, unique: true, required: true },
  discountPercent: { type: Number, required: true }, // percentage e.g. 20 for 20%
  expiresAt: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('Coupon', CouponSchema);
