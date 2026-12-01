const mongoose = require("mongoose");

const auditLogSchema = new mongoose.Schema(
  {
    actorId: { type: mongoose.Schema.Types.ObjectId, ref: "user", default: null, index: true },
    actorRole: { type: String, default: "" },
    action: {
      type: String,
      enum: ["READ", "CREATE", "UPDATE", "DELETE", "APPROVE", "REJECT"],
      required: true,
      index: true,
    },
    resourceType: { type: String, required: true, index: true },
    resourceId: { type: String, default: "" },
    details: { type: String, default: "" },
    ipAddress: { type: String, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

auditLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("AuditLog", auditLogSchema);