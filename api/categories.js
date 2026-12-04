import {categories} from '../lib/pool.js';
export default function handler(req,res){res.status(200).json(categories())}
