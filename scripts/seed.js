import "dotenv/config";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import User from "../src/models/User.js";
import Booking from "../src/models/Booking.js";
import Turf from "../src/models/Turf.js";

const demoUsers = [
  { name: "Admin", email: "admin@turftime.test", password: "Admin123", role: "admin" },
  { name: "Mahmudul Karim", email: "owner@turftime.test", password: "Owner123", role: "owner" },
  { name: "Rakib Hasan", email: "player@turftime.test", password: "Player123", role: "player" },
];

const photo = (number) => `/turfs/turf-${number}.jpg`;

const demoTurfs = [
  { name: "Greenline Arena", area: "Mirpur", address: "Road 4, Section 11, Mirpur", size: "7-a-side", pricePerHour: 2400, facilities: ["Floodlights", "Changing room", "Parking", "Drinking water"], photos: [photo("05"), photo("14"), photo("13")], description: "A full 7-a-side pitch with new grass laid this year. Floodlights are on from 5 PM. Bibs and two match balls are included." },
  { name: "Sector 7 Football Yard", area: "Uttara", address: "Lake Drive Road, Sector 7, Uttara", size: "5-a-side", pricePerHour: 1500, facilities: ["Floodlights", "Washroom", "Drinking water"], photos: [photo("01"), photo("12"), photo("08")], description: "A small caged pitch next to the lake. Good for quick five-a-side games after office hours." },
  { name: "Block C Turf", area: "Bashundhara", address: "Block C, Bashundhara Residential Area", size: "6-a-side", pricePerHour: 2000, facilities: ["Floodlights", "Changing room", "Cafe", "Parking"], photos: [photo("03"), photo("13"), photo("14")], description: "Six-a-side pitch with a covered seating area and a small cafe. Popular with university teams on weekends." },
  { name: "Lakeside Five", area: "Dhanmondi", address: "Road 8A, Dhanmondi", size: "5-a-side", pricePerHour: 1800, facilities: ["Floodlights", "Washroom", "Parking"], photos: [photo("08"), photo("02"), photo("12")], description: "Five-a-side pitch a short walk from Dhanmondi Lake. Morning slots are usually free on weekdays." },
  { name: "Ring Road Sports Ground", area: "Mohammadpur", address: "Ring Road, Mohammadpur", size: "7-a-side", pricePerHour: 2200, facilities: ["Floodlights", "Changing room", "Drinking water"], photos: [photo("06"), photo("14"), photo("11")], description: "A wide pitch with high nets on all sides. Enough room for seven-a-side with substitutes waiting on the bench." },
  { name: "Rooftop Kickabout", area: "Banani", address: "Road 11, Banani", size: "5-a-side", pricePerHour: 2800, facilities: ["Floodlights", "Changing room", "Cafe", "Lift access"], photos: [photo("09"), photo("10"), photo("12")], description: "A rooftop pitch on the ninth floor with a view over Banani. Fully netted, so the ball stays on the roof." },
  { name: "Pallabi Night Pitch", area: "Mirpur", address: "Pallabi Main Road, Mirpur 12", size: "6-a-side", pricePerHour: 1600, facilities: ["Floodlights", "Washroom"], photos: [photo("07"), photo("13"), photo("02")], description: "Open until midnight every day. A simple pitch with good lights and a fair price." },
  { name: "North End Arena", area: "Uttara", address: "Sonargaon Janapath, Sector 12, Uttara", size: "7-a-side", pricePerHour: 2600, facilities: ["Floodlights", "Changing room", "Parking", "Cafe"], photos: [photo("11"), photo("06"), photo("14")], description: "A full size seven-a-side pitch with a covered stand along one side. Parking is inside the gate." },
  { name: "Riverview Turf", area: "Bashundhara", address: "300 Feet Road, near Bashundhara", size: "5-a-side", pricePerHour: 1400, facilities: ["Floodlights", "Parking", "Drinking water"], photos: [photo("02"), photo("12"), photo("08")], description: "A quiet pitch off 300 Feet Road with plenty of parking. The lowest price on the list." },
];

await connectDB();


const removed = await Booking.syncIndexes();
console.log(`Old booking rules removed: ${removed.length ? removed.join(", ") : "none"}`);

for (const demo of demoUsers) {
  const user = (await User.findOne({ email: demo.email })) || new User({ email: demo.email });

  user.name = demo.name;
  user.role = demo.role;
  user.isBlocked = false;
  user.passwordHash = await bcrypt.hash(demo.password, 10);
  await user.save();

  console.log(`Ready: ${demo.email} (${demo.role})`);
}

const owner = await User.findOne({ email: "owner@turftime.test" });
let added = 0;

for (const turf of demoTurfs.toReversed()) {
  if (await Turf.exists({ name: turf.name })) continue;
  await Turf.create({ ...turf, owner: owner._id });
  added++;
}
console.log(`Added ${added} turfs. ${demoTurfs.length - added} were already there.`);

await mongoose.disconnect();