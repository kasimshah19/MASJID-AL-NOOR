import mongoose from 'mongoose';
import env from './env.js';

/**
 * Connects to MongoDB Atlas using validated config.
 * Exits the process with a clear error message if the connection fails.
 */
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.mongodbUri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.error(`MongoDB connection failed: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;
