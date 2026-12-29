import mongoose from 'mongoose';

export async function connectDb(uri: string) {
  // Fail fast when the database is unreachable instead of hanging requests.
  mongoose.set('bufferTimeoutMS', 5000);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
}
