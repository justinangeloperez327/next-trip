import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const DAY_MS = 24 * 60 * 60 * 1000;
const start = new Date("2027-05-10T00:00:00.000Z");

type Seed = {
  title: string;
  activities: {
    time?: string;
    title: string;
    location?: string;
    category: "SIGHTSEEING" | "FOOD" | "TRANSPORT" | "LODGING" | "ACTIVITY" | "OTHER";
  }[];
};

const plan: Seed[] = [
  {
    title: "Arrive in Tbilisi",
    activities: [
      { time: "14:00", title: "Land at Tbilisi International Airport", location: "TBS", category: "TRANSPORT" },
      { time: "16:00", title: "Check in to hotel", location: "Old Tbilisi", category: "LODGING" },
      { time: "19:30", title: "Khinkali dinner", location: "Sololaki", category: "FOOD" },
    ],
  },
  {
    title: "Old Tbilisi",
    activities: [
      { time: "09:30", title: "Cable car to Narikala Fortress", location: "Rike Park", category: "SIGHTSEEING" },
      { time: "12:00", title: "Sulfur baths", location: "Abanotubani", category: "ACTIVITY" },
      { time: "17:00", title: "Walk Rustaveli Avenue", category: "SIGHTSEEING" },
    ],
  },
  {
    title: "Day trip to Kazbegi",
    activities: [
      { time: "08:00", title: "Drive the Georgian Military Road", category: "TRANSPORT" },
      { time: "10:30", title: "Ananuri Fortress", category: "SIGHTSEEING" },
      { time: "13:30", title: "Hike to Gergeti Trinity Church", location: "Stepantsminda", category: "ACTIVITY" },
    ],
  },
  {
    title: "Mtskheta and wine",
    activities: [
      { time: "10:00", title: "Jvari Monastery", location: "Mtskheta", category: "SIGHTSEEING" },
      { time: "12:00", title: "Svetitskhoveli Cathedral", location: "Mtskheta", category: "SIGHTSEEING" },
      { time: "18:00", title: "Wine tasting", location: "Tbilisi", category: "FOOD" },
    ],
  },
  {
    title: "Fly home",
    activities: [
      { time: "10:00", title: "Dry Bridge flea market", category: "SIGHTSEEING" },
      { time: "15:00", title: "Depart Tbilisi", location: "TBS", category: "TRANSPORT" },
    ],
  },
];

async function main() {
  await prisma.trip.create({
    data: {
      title: "Georgia getaway",
      destination: "Tbilisi, Georgia",
      startDate: start,
      endDate: new Date(start.getTime() + (plan.length - 1) * DAY_MS),
      notes: "Example 5-day itinerary. Edit or delete it any time.",
      days: {
        create: plan.map((day, i) => ({
          dayNumber: i + 1,
          date: new Date(start.getTime() + i * DAY_MS),
          title: day.title,
          activities: {
            create: day.activities.map((a, position) => ({ ...a, position })),
          },
        })),
      },
    },
  });
  console.log("Seeded the Georgia getaway example trip.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
