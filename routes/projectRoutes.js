const express = require("express");
const router = express.Router();
const Project = require("../models/Project");
const upload = require("../middleware/upload");
const fs = require("fs");
const path = require("path");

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
  const page = parseInt(req.query.page) || 1; // default to page 1
  const limit = parseInt(req.query.limit) || 5; // default to 5 per page

  try {
    const total = await Project.countDocuments();
    const projects = await Project.find()
      .skip((page - 1) * limit)
      .limit(limit)
      .sort({ createdAt: -1 }); // optional: newest first

    res.json({
      projects,
      total,
      page,
      hasMore: page * limit < total,
    });
  } catch (err) {
    res.status(500).json({ error: "Server Error" });
  }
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
      ? req.files.map((f) => `/uploads/${f.filename}`)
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
 *               removedImages:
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
    if (!project) return res.status(404).json({ message: "Not found" });

    // Parse keyFeatures if provided
    if (req.body.keyFeatures) {
      req.body.keyFeatures = JSON.parse(req.body.keyFeatures);
    }

    // Add newly uploaded images
    const newImages = req.files
      ? req.files.map((f) => `/uploads/${f.filename}`)
      : [];
    let updatedImages = project.images.concat(newImages);

    // Remove images if requested
    if (req.body.removedImages) {
      // const removeList = JSON.parse(req.body.removedImages);
      const removeList = req.body.removedImages;
      updatedImages = updatedImages.filter((imgPath) => {
        if (removeList.includes(imgPath)) {
          const filePath = path.join(__dirname, "..", imgPath);
          if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
          return false; // remove from array
        }
        return true; // keep
      });
    }

    const updatedProject = await Project.findByIdAndUpdate(
      req.params.id,
      { ...req.body, images: updatedImages },
      { new: true }
    );

    res.json(updatedProject);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const project = await Project.findById(req.params.id);
    if (!project) return res.status(404).json({ message: "Not found" });

    // Delete all images from disk
    project.images.forEach((imgPath) => {
      const filePath = path.join(__dirname, "..", imgPath);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    });

    await project.deleteOne();
    res.json({ message: "Project & images deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
