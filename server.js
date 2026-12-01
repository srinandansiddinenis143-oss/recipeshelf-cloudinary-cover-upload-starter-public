import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import upload, { UnsupportedFileError } from "./config/upload.js";
import { uploadCoverBuffer, deleteCover, MediaServiceError } from "./config/cloudinary.js";

const app = express();
const port = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const recipes = [
  {
    id: "r1",
    title: "Roasted Tomato Pasta",
    coverUrl: null,
    coverPublicId: null,
  },
  {
    id: "r2",
    title: "Lemon Rice Bowl",
    coverUrl: null,
    coverPublicId: null,
  },
];

app.get("/health", (req, res) => {
  res.json({ status: "ok", app: "RecipeShelf" });
});

app.get("/api/recipes", (req, res) => {
  res.json({ recipes });
});

app.get("/api/recipes/:recipeId", (req, res) => {
  const recipe = recipes.find((item) => item.id === req.params.recipeId);

  if (!recipe) {
    return res.status(404).json({ message: "Recipe not found" });
  }

  return res.json({ recipe });
});

function findRecipe(recipeId) {
  return recipes.find((item) => item.id === recipeId);
}

// Look the recipe up BEFORE multer reads the body, so an unknown recipe never
// causes a cloud upload.
function loadRecipe(req, res, next) {
  const recipe = findRecipe(req.params.recipeId);
  if (!recipe) {
    return res.status(404).json({ message: "Recipe not found" });
  }
  req.recipe = recipe;
  next();
}

app.post(
  "/api/recipes/:recipeId/cover",
  loadRecipe,
  upload.single("cover"),
  async (req, res, next) => {
    if (!req.file) {
      return res.status(400).json({ message: "Cover image is required (field: cover)" });
    }

    const recipe = req.recipe;
    const oldPublicId = recipe.coverPublicId;

    try {
      // 1. Upload the new cover first.
      const { secureUrl, publicId } = await uploadCoverBuffer(req.file.buffer);

      // 2. Save the new state only after the upload succeeded.
      recipe.coverUrl = secureUrl;
      recipe.coverPublicId = publicId;

      // 3. Only now is it safe to remove the old asset. A failed delete leaves an
      //    orphan in Cloudinary but never breaks the recipe's working cover.
      if (oldPublicId && oldPublicId !== publicId) {
        deleteCover(oldPublicId).catch((error) =>
          console.error(`Failed to delete old cover ${oldPublicId}:`, error.message)
        );
      }

      return res.status(201).json({ recipeId: recipe.id, coverUrl: secureUrl });
    } catch (error) {
      return next(error);
    }
  }
);

app.use((error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ message: "Cover image is too large" });
    }

    if (error.code === "LIMIT_UNEXPECTED_FILE") {
      return res.status(400).json({ message: `Unexpected field "${error.field}". Send the file as "cover".` });
    }

    return res.status(400).json({ message: error.message });
  }

  if (error instanceof UnsupportedFileError) {
    return res.status(400).json({ message: error.message });
  }

  if (error instanceof MediaServiceError) {
    console.error("Cloudinary error:", error.cause?.message ?? error.cause);
    return res.status(502).json({ message: "Cover upload service is unavailable. Please try again later." });
  }

  console.error(error);
  return res.status(500).json({ message: "Unexpected server error" });
});

app.listen(port, () => {
  console.log(`RecipeShelf API running on http://localhost:${port}`);
});
