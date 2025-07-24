const express = require("express");
const router = express.Router();
const Project = require("../models/Project");
const upload = require("../middleware/upload");
const cloudinary = require("../config/cloudinary");

/**
 * @swagger
 * components:
 *   schemas:
 *     KeyFeature:
 *       type: object
 *       properties:
 *         feature:
 *           type: string
 *     Project:
 *       type: object
 *       required:
 *         - type
 *         - title
 *         - description
 *       properties:
 *         _id:
 *           type: string
 *         type:
 *           type: string
 *         title:
 *           type: string
 *         description:
 *           type: string
 *         keyFeatureDescription:
 *           type: string
 *         keyFeatures:
 *           type: array
 *           items:
 *             $ref: '#/components/schemas/KeyFeature'
 *         appStoreLink:
 *           type: string
 *         playStoreLink:
 *           type: string
 *         images:
 *           type: array
 *           items:
 *             type: string
 */

/**
 * @swagger
 * /api/projects:
 *   get:
 *     summary: Get all projects
 *     tags: [Projects]
 *     responses:
 *       200:
 *         description: List of all projects
 *   post:
 *     summary: Create a new project
 *     tags: [Projects]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               keyFeatures:
 *                 type: string
 *                 example: '[{"feature":"Fast"},{"feature":"Secure"}]'
 *               keyFeatureDescription:
 *                 type: string
 *               appStoreLink:
 *                 type: string
 *               playStoreLink:
 *                 type: string
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       201:
 *         description: Project created
 */
router.get("/", async (req, res) => {
  const projects = await Project.find();
  res.json(projects);
});

router.post("/", upload.array("images", 10), async (req, res) => {
  try {
    const {
      type,
      title,
      description,
      keyFeatures,
      keyFeatureDescription,
      appStoreLink,
      playStoreLink,
    } = req.body;

    const images = req.files
      ? req.files.map((file) => ({
          url: file.path, // Cloudinary URL
          public_id: file.filename, // public_id for deleting later
        }))
      : [];

    const project = await Project.create({
      type,
      title,
      description,
      keyFeatures: keyFeatures ? JSON.parse(keyFeatures) : [],
      keyFeatureDescription,
      appStoreLink,
      playStoreLink,
      images,
    });

    res.status(201).json(project);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

/**
 * @swagger
 * /api/projects/{id}:
 *   get:
 *     summary: Get a project by ID
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Single project details
 *   put:
 *     summary: Update a project
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: false
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               keyFeatures:
 *                 type: string
 *                 example: '[{"feature":"Fast"},{"feature":"Secure"}]'
 *               keyFeatureDescription:
 *                 type: string
 *               appStoreLink:
 *                 type: string
 *               playStoreLink:
 *                 type: string
 *               removeImages:
 *                 type: string
 *                 example: '["/uploads/old-image1.jpg","/uploads/old-image2.jpg"]'
 *               images:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *     responses:
 *       200:
 *         description: Updated project
 *   delete:
 *     summary: Delete a project
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Project deleted
 */
router.get("/:id", async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) return res.status(404).json({ message: "Not found" });
  res.json(project);
});

router.put("/:id", upload.array("images", 10), async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: "Project not found" });

    // Parse keyFeatures if provided
    if (req.body.keyFeatures) {
      req.body.keyFeatures = JSON.parse(req.body.keyFeatures);
    }

    // Parse removeImages list if provided
    let removeImages = [];
    if (req.body.removeImages) {
      removeImages = JSON.parse(req.body.removeImages); // array of public_ids
    }

    // 1️⃣ Remove selected images from Cloudinary
    let remainingImages = project.images.filter((img) => {
      if (removeImages.includes(img.public_id)) {
        cloudinary.uploader.destroy(img.public_id); // async delete
        return false; // filter out removed images
      }
      return true; // keep other images
    });

    // 2️⃣ Upload new images (if any)
    const newImages = req.files
      ? req.files.map((file) => ({
          url: file.path, // Cloudinary secure URL
          public_id: file.filename, // public_id for future deletion
        }))
      : [];

    // Combine remaining old + new
    const finalImages = remainingImages.concat(newImages);

    // 3️⃣ Update project in DB
    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      {
        ...req.body,
        images: finalImages,
      },
      { new: true }
    );

    res.json(updatedProject);
  } catch (err) {
    console.error(err);
    res.status(400).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: "Not found" });

    // Delete from Cloudinary
    for (let img of project.images) {
      if (img.public_id) {
        await cloudinary.uploader.destroy(img.public_id);
      }
    }

    await project.deleteOne();
    res.json({ message: "Project & images deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
