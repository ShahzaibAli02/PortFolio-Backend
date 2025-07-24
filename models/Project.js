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
    images: [
      {
        url: String,
        public_id: String,
      },
    ],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Project", projectSchema);
