if (process.env.NODE_ENV && process.env.NODE_ENV !== "development") {
  throw new Error("The API development command requires NODE_ENV=development.");
}

process.env.NODE_ENV = "development";

// Start the app but handle pool connection gracefully
import("../src/index.js").then((module) => {
  // Module initialization happens in index.js
}).catch((error) => {
  console.error("Failed to initialize API:", error);
  process.exit(1);
});
