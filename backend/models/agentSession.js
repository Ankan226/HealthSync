const mongoose = require("mongoose");

const agentSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true, index: true },
    step: { type: String, default: "doctor_approval" },
    context: { type: mongoose.Schema.Types.Mixed, default: {} },

    approvals: {
      doctor: { type: Boolean, default: false },
      slot: { type: Boolean, default: false },
      paymentMethod: { type: Boolean, default: false },
      cash: { type: Boolean, default: false },
    },

    messageCount: { type: Number, default: 0 },

    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { timestamps: true, minimize: false }
);

module.exports = mongoose.model("AgentSession", agentSessionSchema);