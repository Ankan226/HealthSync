const mongoose = require("mongoose");

const needsFile = function () {
  return this.recordType === "report";
};

const medicalReportSchema = new mongoose.Schema(
  {
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Appointment", default: null },

    recordType: { type: String, enum: ["visit", "diagnosis", "report"], default: "report", index: true },

    title: { type: String, required: true, trim: true, maxlength: 150 },
    diagnosis: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
      required: function () {
        return this.recordType === "diagnosis";
      },
    },
    description: { type: String, trim: true, default: "" }, 
    reportDate: { type: Date, default: Date.now },

    filePath: { type: String, default: "", required: needsFile },
    fileName: { type: String, default: "", required: needsFile },
    fileType: { type: String, default: "", required: needsFile },
    fileSize: { type: Number, default: 0, required: needsFile },
  },
  { timestamps: true }
);

module.exports = mongoose.model("MedicalReport", medicalReportSchema);