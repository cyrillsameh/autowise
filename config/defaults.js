// Starting data shared by seed.js and migrate.js
const SERVICES = {
    "Oil change": 800,
    "Brake inspection": 1200,
    "Tyre rotation": 400,
    "AC check": 900,
    "Full service": 2500
};

const CARS = [
    { id: 1, name: "Ford Focus", type: "Hatchback", price: 650000, rent: 1200, image: "images/focus.jpg" },
    { id: 2, name: "Toyota Fortuner", type: "SUV", price: 3800000, rent: 3500, image: "images/fortuner.jpg" },
    { id: 3, name: "BMW 3 Series", type: "Sedan", price: 3500000, rent: 3000, image: "images/bmw-3-series.jpg" },
    { id: 4, name: "Nissan Sunny", type: "Sedan", price: 750000, rent: 900, image: "images/sunny.jpg" },
    { id: 5, name: "Hyundai Tucson", type: "SUV", price: 1100000, rent: 1800, image: "images/tucson.jpg" },
    { id: 6, name: "BMW M3 E30", type: "Classic coupe", price: 2500000, rent: 4000, image: "images/bmw-m3-e30.jpg" },
    { id: 7, name: "Volkswagen ID.4", type: "Electric", price: 1950000, rent: 2500, image: "images/id4.jpg" },
    { id: 8, name: "Jeep Grand Cherokee SRT", type: "SUV", price: 4800000, rent: 5500, image: "images/jeep-grand-cherokee.jpg" },
    { id: 9, name: "Honda Accord", type: "Sedan", price: 900000, rent: 1300, image: "images/accord.jpg" },
    { id: 10, name: "Tesla Model 3", type: "Electric", price: 2400000, rent: 3200, image: "images/tesla-model-3.jpg" }
];

module.exports = { SERVICES, CARS };
