const mongoose = require("mongoose");

const keyFeatureSchema = new mongoose.Schema({
  feature: { type: String, required: true },
});

const projectSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    title: { type: String, required: true },
    description: { type: String, required: true },
    keyFeatures: [keyFeatureSchema], // array of objects
    keyFeatureDescription: { type: String, required: true },
    appStoreLink: { type: String },
    playStoreLink: { type: String },
    images: [String], // ✅ now just an array of strings
  },
  { timestamps: true }
);

module.exports = mongoose.model("Project", projectSchema);
