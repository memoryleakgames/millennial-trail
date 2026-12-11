/* Millennial Trail: world data. Cities, the map, routes, roadside stops, stuff, puppets and endings.
 * Everything here is invented: no real places, brands or people. Event writing lives in events.js. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});

  // Map positions are fractions of the map board (x right, y down). v1 = the eastern half plus Dry Wells.
  MT.CITIES = {
    hometown: {
      name: "Hometown", type: "Where you grew up", region: "Midwest", x: 0.52, y: 0.40,
      rent: 0, pay: 450, biome: "plains", oddity: "The Mall That Time Forgot",
      reasons: ["Your old room is free", "Mom already made up the bed", "The dog misses you. Allegedly."],
      blurb: "Your posters are still up. So is the glow-in-the-dark ceiling."
    },
    collegeville: {
      name: "Collegeville", type: "College town", region: "Midwest", x: 0.60, y: 0.46,
      rent: 650, pay: 900, biome: "plains", oddity: "The Bar With The Couch In It",
      reasons: ["Grad school said yes", "Cheap rent, too many bars", "A barista job with 'growth potential'"],
      blurb: "Everyone is 21 forever except you."
    },
    brickport: {
      name: "Brickport", type: "Big expensive coast city", region: "Northeast", x: 0.88, y: 0.30,
      rent: 2400, pay: 2600, biome: "hills", oddity: "The Line For The Brunch Place",
      reasons: ["The career job. 40% more money, 80% more rent.", "A closet with a window, $2,400", "Everyone you know is already there"],
      blurb: "Your bedroom is also your kitchen is also your office."
    },
    rustwater: {
      name: "Rustwater", type: "Old factory city", region: "Rust Belt", x: 0.73, y: 0.38,
      rent: 800, pay: 1150, biome: "plains", oddity: "The Converted Factory Of Everything",
      reasons: ["You can afford a whole floor", "Your friend's band needs a drummer and a landlord", "A job at a startup in an old pickle plant"],
      blurb: "Rent is cheap. Everyone has a kiln."
    },
    twangville: {
      name: "Twangville", type: "Music and bachelorette city", region: "South", x: 0.66, y: 0.62,
      rent: 1500, pay: 1600, biome: "south", oddity: "The Pedal Tavern Depot",
      reasons: ["Your friend's band is finally touring", "Six weddings this year, might as well live there", "A job managing a hot-chicken empire"],
      blurb: "Every Saturday a bride on a pedal bus yells at you."
    },
    sunsprawl: {
      name: "Sunsprawl", type: "Sunbelt suburb", region: "South", x: 0.77, y: 0.73,
      rent: 1700, pay: 1900, biome: "south", oddity: "The Lawn Competition",
      reasons: ["A house with a lawn and a 50-minute commute", "Your partner's company relocated", "Grandparents nearby. Free babysitting, they claim."],
      blurb: "Your HOA has opinions about your mailbox."
    },
    drywells: {
      name: "Dry Wells", type: "Desert town", region: "Southwest", x: 0.30, y: 0.70,
      rent: 700, pay: 1000, biome: "desert", oddity: "The Crystal Shop And Notary",
      reasons: ["Cheap, sunny, nothing open after 8", "Remote job, zero distractions", "Your aunt left you a trailer. And her cats."],
      blurb: "Your skin has never been this dry or this calm."
    }
  };
  MT.START_CITY = "hometown";

  // Roads between cities. biomes: the road biomes the trip crosses, in order.
  MT.ROADS = [
    ["hometown", "collegeville", ["plains"]],
    ["hometown", "rustwater", ["plains"]],
    ["hometown", "twangville", ["plains", "south"]],
    ["hometown", "drywells", ["plains", "desert"]],
    ["collegeville", "rustwater", ["plains"]],
    ["collegeville", "twangville", ["plains", "south"]],
    ["collegeville", "brickport", ["plains", "hills"]],
    ["rustwater", "brickport", ["hills"]],
    ["rustwater", "twangville", ["hills", "south"]],
    ["twangville", "sunsprawl", ["south"]],
    ["twangville", "drywells", ["south", "desert"]],
    ["sunsprawl", "brickport", ["south", "hills"]],
    ["sunsprawl", "drywells", ["south", "desert"]]
  ];
  MT.neighbors = function (id) {
    var out = [];
    MT.ROADS.forEach(function (r) {
      if (r[0] === id) out.push({ to: r[1], biomes: r[2] });
      else if (r[1] === id) out.push({ to: r[0], biomes: r[2].slice().reverse() });
    });
    return out;
  };

  MT.BIOMES = {
    plains: { name: "Farmland plains", sky: "#F3D9A8", ground: "#B9A46A", far: "#9DB06A" },
    hills: { name: "Northeast hills", sky: "#E7D7B8", ground: "#7E9A5B", far: "#6B8A63" },
    south: { name: "The humid South", sky: "#F2D0A0", ground: "#8DAA5C", far: "#5E8A4E" },
    desert: { name: "The desert", sky: "#F4CFA0", ground: "#D8B27A", far: "#C07B52" }
  };

  // Routes: what you pick after the city. legs = drive legs; gas = per leg at normal pace.
  MT.ROUTES = {
    fast: { name: "Fast", line: "Interstate. Gas station sushi.", legs: 3, gas: 90, sanity: -6, stops: 1 },
    cheap: { name: "Cheap", line: "Back roads. Free couches.", legs: 4, gas: 55, sanity: -8, stops: 2 },
    scenic: { name: "Scenic", line: "Slow, pretty, many photos.", legs: 4, gas: 70, sanity: 2, stops: 2 }
  };

  MT.PACE = {
    chill: { name: "Chill", speed: 0.7, gas: 0.85, sanity: 1, car: 0.6, secs: 11 },
    normal: { name: "Normal", speed: 1, gas: 1, sanity: 0, car: 1, secs: 8 },
    push: { name: "Push", speed: 1.5, gas: 1.25, sanity: -5, car: 1.8, secs: 5.5 }
  };

  // Roadside stops. biome: where they appear ("any" = everywhere).
  // Small towns you pass through, one per landscape, for the welcome signs.
  MT.TOWNS = {
    plains: { town: "Corncrib", pop: "1,204" }, hills: { town: "Maple Notch", pop: "3,310" },
    south: { town: "Possum Bend", pop: "912" }, desert: { town: "Dusty Gulch", pop: "418" }
  };
  MT.STOPS = {
    avocado: { name: "The Giant Avocado", biome: "desert", sign: "GIANT AVOCADO 2 MI" },
    motel: { name: "The Sleepy Pines Motel", biome: "any", sign: "MOTEL · VACANCY · ICE" },
    diner: { name: "Dot's Diner", biome: "any", sign: "PIE · COFFEE · PIE" },
    truckstop: { name: "Big Rig Oasis", biome: "plains", sign: "SHOWERS · JERKY · FAITH" },
    couch: { name: "Dev's couch", biome: "any", sign: "Your college roommate lives here, you think" },
    yardsale: { name: "A yard sale", biome: "south", sign: "YARD SALE → EVERYTHING MUST GO" },
    lookout: { name: "Scenic lookout", biome: "hills", sign: "SCENIC VIEW · 1/2 MI" },
    outlet: { name: "The outlet mall", biome: "hills", sign: "OUTLETS · 40 STORES · NO CLOCKS" },
    cornmaze: { name: "The corn maze", biome: "plains", sign: "WORLD'S 4TH BIGGEST CORN MAZE" },
    barnwedding: { name: "A barn wedding", biome: "south", sign: "JESS + TAYLOR → (it's today)" }
  };
  MT.stopsFor = function (biome) {
    return Object.keys(MT.STOPS).filter(function (k) {
      var b = MT.STOPS[k].biome; return b === "any" || b === biome;
    });
  };

  // Stuff. slots = car space. kind: useful, sentimental, heavy. joy = sanity when it makes the trip.
  MT.STUFF = {
    mattress: { name: "Mattress", slots: 3, kind: "useful", value: 40, joy: 3 },
    couch: { name: "The couch", slots: 4, kind: "heavy", value: 60, joy: 4 },
    kitchenbox: { name: "Box marked KITCHEN??", slots: 1, kind: "useful", value: 5, joy: 1 },
    records: { name: "Record crate", slots: 1, kind: "sentimental", value: 80, joy: 4 },
    lamp: { name: "The good lamp", slots: 1, kind: "useful", value: 15, joy: 2 },
    guitar: { name: "Guitar you'll learn someday", slots: 2, kind: "sentimental", value: 90, joy: 2 },
    bike: { name: "Bike", slots: 2, kind: "useful", value: 70, joy: 2 },
    tv: { name: "Big TV", slots: 2, kind: "heavy", value: 120, joy: 3 },
    books: { name: "Books you've read twice", slots: 2, kind: "sentimental", value: 10, joy: 3 },
    quilt: { name: "Grandma's quilt", slots: 1, kind: "sentimental", value: 0, joy: 5 },
    console: { name: "Old game console", slots: 1, kind: "sentimental", value: 50, joy: 3 },
    airfryer: { name: "Air fryer", slots: 1, kind: "useful", value: 30, joy: 2 },
    desk: { name: "Standing desk (sitting)", slots: 3, kind: "heavy", value: 100, joy: 1 },
    poster: { name: "Framed band poster", slots: 1, kind: "sentimental", value: 5, joy: 3 },
    beanbag: { name: "Bean bag", slots: 2, kind: "heavy", value: 5, joy: 2 },
    espresso: { name: "Espresso machine", slots: 1, kind: "useful", value: 110, joy: 3 },
    dresser: { name: "Curbside dresser", slots: 3, kind: "heavy", value: 20, joy: 1 },
    yogamat: { name: "Yoga mat, mint condition", slots: 1, kind: "useful", value: 10, joy: 1 },
    knife: { name: "One really good knife", slots: 1, kind: "useful", value: 40, joy: 2 },
    ficus: { name: "Fake ficus", slots: 1, kind: "heavy", value: 0, joy: 0 }
  };
  MT.START_STUFF = ["mattress", "kitchenbox", "records", "lamp", "books", "quilt", "console", "poster", "beanbag", "dresser", "guitar"];

  MT.VEHICLES = {
    hatch: { name: "Your hatchback", slots: 10, cost: 0, line: "Free. Smells like fries." },
    truck: { name: "Rental truck", slots: 20, cost: 450, line: "Huge. Terrifying to park." },
    van: { name: "Your friend's van", slots: 15, cost: 0, line: "Free, if {vanfriend} comes along.", needs: "van" },
    pods: { name: "Shipping pods", slots: 40, cost: 3200, line: "Luxury. Ha." }
  };

  // Puppets: "look" picks the art. Names are suggestions; keyboards can type any name.
  MT.YOU_LOOKS = [
    { id: "you1", name: "Beanie and cardigan" },
    { id: "you2", name: "Bangs and denim jacket" }
  ];
  MT.FRIENDS = [
    { id: "f1", quirk: "never", line: "Has never driven. Will never drive.", names: ["Kels", "Dev", "Mo"] },
    { id: "f2", quirk: "van", line: "Owns a van. Lives in it, kind of.", names: ["Rae", "Juno", "Sam"] },
    { id: "f3", quirk: "broke", line: "Always broke. Always buying rounds.", names: ["Benji", "Tash", "Ollie"] },
    { id: "f4", quirk: "plans", line: "Has a spreadsheet for this trip.", names: ["Priya", "Max", "Bea"] }
  ];
  MT.PARTNERS = [
    { id: "p1", names: ["Alex", "Jordan", "Robin"] },
    { id: "p2", names: ["Sky", "Casey", "Noor"] }
  ];
  MT.PETS = {
    cat: { name: "Cat", names: ["Waffles", "Biscuit", "Mr. Pickles"], line: "Judges everyone. Escapes at rest stops." },
    dog: { name: "Dog", names: ["Pancake", "Moose", "Gravy"], line: "Loves the car. Hates the vet. Same car." },
    fish: { name: "Fish", names: ["Bubbles", "Gary", "Sushi (no)"], line: "Rides in a bag in the cupholder." }
  };
  MT.PLANTS = {
    pothos: { name: "Pothos", names: ["Lord Vine", "Trailmix", "Pathos"], line: "Unkillable. You will test this." },
    fern: { name: "Fern", names: ["Fernando", "Drama", "Crispy"], line: "Dies if you look at it. Very loyal." }
  };
  MT.YOU_NAMES = ["Sam", "Jess", "Chris", "Taylor", "Jamie", "Riley"];

  MT.ENDINGS = {
    own: { name: "A place of your own", line: "Thirty-one, a mortgage, and a drawer just for batteries." },
    roommates: { name: "Still renting, with roommates", line: "Thirty-one and the chore wheel still has your name on it." },
    bedroom: { name: "Back in your childhood bedroom", line: "The glow-in-the-dark stars still work. So do you, mostly." },
    burned: { name: "You have burned out", line: "Your friends drove you home. Your mom made soup. You'll be okay." }
  };
})();
