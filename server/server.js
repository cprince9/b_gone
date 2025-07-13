import 'dotenv/config';
import express from 'express';  
import cors from 'cors';
import connectDB from './configs/mongodb.js';

//App conf
const PORT = process.env.PORT || 4000
const  app = express()
await connectDB()

// Initialise middleWare
app.use(express.json())
app.use(cors())

// API rountes
app.get('/', (req, res)=> res.send("API Working"))


app.listen(PORT, ()=>console.log("Server Running on port " + PORT))





