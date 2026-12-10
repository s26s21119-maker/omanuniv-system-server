import mongoose from "mongoose";

// Connects to MongoDB using MONGO_URI. If the connection fails the server stops, because nothing can work without the database.
export default async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log(`MongoDB connected: ${mongoose.connection.name}`);
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    process.exit(1);
  }
}
