export const SPECIALTIES = [
  "Cardiology",
  "Dermatology",
  "General Medicine",
  "Neurology",
  "Pediatrics",
  "Orthopedics",
  "Psychiatry",
  "ENT",
  "Gynecology",
  "Ophthalmology",
  "Gastroenterology",
  "Endocrinology",
  "Pulmonology",
  "Urology",
];

export const FREQUENCIES = [
  "Once daily",
  "Twice daily",
  "Three times daily",
  "Every 8 hours",
  "At bedtime",
  "As needed",
];


export const DAYS = [
  { label: "Monday", dow: 1 },
  { label: "Tuesday", dow: 2 },
  { label: "Wednesday", dow: 3 },
  { label: "Thursday", dow: 4 },
  { label: "Friday", dow: 5 },
  { label: "Saturday", dow: 6 },
  { label: "Sunday", dow: 0 },
];

export const homeFor = (role) => (role === "doctor" ? "/doctor" : role === "admin" ? "/admin" : "/patient");