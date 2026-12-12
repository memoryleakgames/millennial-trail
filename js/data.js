/* Millennial Trail: world data. Cities, the map, routes, roadside stops, stuff, puppets and endings.
 * Everything here is invented: no real places, brands or people. Event writing lives in events.js. */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});

  // Map positions are fractions of the map board (x right, y down). 14 cities across the whole country.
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
    },
    capitolflats: {
      name: "Capitol Flats", type: "Government town", region: "Mid-Atlantic", x: 0.83, y: 0.42,
      rent: 1900, pay: 2100, biome: "hills", oddity: "The Lanyard Store",
      reasons: ["A stable job with a lanyard", "Your internship turned into a real job", "Your partner got a fellowship. It has a lanyard too."],
      blurb: "Everyone's job is 'policy.' Nobody explains which."
    },
    saltair: {
      name: "Saltair", type: "Beach town", region: "Gulf Coast", x: 0.66, y: 0.80,
      rent: 1300, pay: 1200, biome: "south", oddity: "The Hurricane Party Supply",
      reasons: ["Remote job by the sea", "Your parents retired here and need 'help'", "Rent is cheap until hurricane season"],
      blurb: "Flip-flops are formalwear. Insurance is a myth."
    },
    lakeshore: {
      name: "Lakeshore", type: "Lake town", region: "Great Lakes", x: 0.62, y: 0.30,
      rent: 900, pay: 1100, biome: "lakes", oddity: "The Polar Plunge Club",
      reasons: ["Your partner's family is here", "A lake house for the price of a parking spot", "Your aunt needs help running the marina"],
      blurb: "Every house has a canoe. Every canoe has a story."
    },
    pinepeak: {
      name: "Pinepeak", type: "Mountain ski town", region: "Mountains", x: 0.33, y: 0.42,
      rent: 1600, pay: 1300, biome: "mountains", oddity: "The Gondola To Nowhere",
      reasons: ["The 'I'll live outdoors now' phase", "A ski-lift job with a free season pass", "Eight roommates, one cabin, zero regrets"],
      blurb: "Everyone has three jobs and a very expensive bike."
    },
    drizzleton: {
      name: "Drizzleton", type: "Rainy coffee city", region: "Pacific Northwest", x: 0.13, y: 0.16,
      rent: 2000, pay: 2300, biome: "coast", oddity: "The Umbrella Museum",
      reasons: ["A tech job, and it's always raining", "Your friend opened a coffee roaster", "You want to own a raincoat that means it"],
      blurb: "It isn't raining. It's 'misting.' It's always misting."
    },
    startupbay: {
      name: "Startup Bay", type: "Tech city", region: "California", x: 0.08, y: 0.50,
      rent: 3200, pay: 3400, biome: "coast", oddity: "The Robot Delivery Depot",
      reasons: ["Stock options in a company that might fold", "A backyard cottage, only $3,200", "Your partner's startup got funding. Allegedly."],
      blurb: "Your landlord is 26 and has a podcast about real estate."
    },
    nowherejunction: {
      name: "Nowhere Junction", type: "Tiny prairie town", region: "Plains", x: 0.44, y: 0.32,
      rent: 300, pay: 700, biome: "plains", oddity: "The $1 Ghost Town",
      reasons: ["A whole house for $300", "A bet on a ghost town that's for sale", "Absolutely nobody will find you here"],
      blurb: "Population 61. Sixty-two now. The sign guy is on his way."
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
    ["sunsprawl", "drywells", ["south", "desert"]],
    ["capitolflats", "brickport", ["hills"]],
    ["capitolflats", "rustwater", ["hills"]],
    ["capitolflats", "sunsprawl", ["hills", "south"]],
    ["saltair", "sunsprawl", ["south"]],
    ["saltair", "twangville", ["south"]],
    ["saltair", "drywells", ["south", "desert"]],
    ["lakeshore", "hometown", ["lakes", "plains"]],
    ["lakeshore", "collegeville", ["lakes", "plains"]],
    ["lakeshore", "rustwater", ["lakes"]],
    ["nowherejunction", "hometown", ["plains"]],
    ["nowherejunction", "lakeshore", ["plains", "lakes"]],
    ["nowherejunction", "pinepeak", ["plains", "mountains"]],
    ["drywells", "pinepeak", ["desert", "mountains"]],
    ["pinepeak", "drizzleton", ["mountains", "coast"]],
    ["pinepeak", "startupbay", ["mountains", "desert"]],
    ["drizzleton", "startupbay", ["coast"]],
    ["startupbay", "drywells", ["desert"]]
  ];
  MT.neighbors = function (id) {
    var out = [];
    MT.ROADS.forEach(function (r) {
      if (r[0] === id) out.push({ to: r[1], biomes: r[2] });
      else if (r[1] === id) out.push({ to: r[0], biomes: r[2].slice().reverse() });
    });
    return out;
  };

  // A trip to any city: the shortest chain of roads, the cities it passes through, and the road biomes in order.
  MT.tripTo = function (from, to) {
    var prev = {}, queue = [from], seen = {}; seen[from] = 1;
    while (queue.length) {
      var c = queue.shift(); if (c === to) break;
      MT.neighbors(c).forEach(function (n) { if (!seen[n.to]) { seen[n.to] = 1; prev[n.to] = c; queue.push(n.to); } });
    }
    if (!seen[to]) return null;
    var path = [to]; while (path[0] !== from) path.unshift(prev[path[0]]);
    var biomes = [];
    for (var i = 1; i < path.length; i++) {
      MT.neighbors(path[i - 1]).filter(function (n) { return n.to === path[i]; })[0].biomes.forEach(function (b) { if (biomes[biomes.length - 1] !== b) biomes.push(b); });
    }
    return { to: to, path: path, hops: path.length - 1, biomes: biomes };
  };

  MT.BIOMES = {
    plains: { name: "Farmland plains", sky: "#F3D9A8", ground: "#B9A46A", far: "#9DB06A" },
    hills: { name: "Northeast hills", sky: "#E7D7B8", ground: "#7E9A5B", far: "#6B8A63" },
    south: { name: "The humid South", sky: "#F2D0A0", ground: "#8DAA5C", far: "#5E8A4E" },
    mountains: { name: "The mountains", sky: "#E6DCC8", ground: "#8FA46A", far: "#9AA6B0" },
    coast: { name: "The misty Pacific coast", sky: "#DCD8C8", ground: "#6F8E58", far: "#5E7A6A" },
    lakes: { name: "Lakes and woods", sky: "#E8DCC0", ground: "#88A65E", far: "#6E9AB0" },
    desert: { name: "The desert", sky: "#F4CFA0", ground: "#D8B27A", far: "#C07B52" }
  };

  // Routes: what you pick after the city. legs = drive legs; gas = per leg at normal pace.
  MT.ROUTES = {
    fast: { name: "Fast", line: "Interstate. Gas station sushi.", legs: 3, gas: 90, sanity: -6, stops: 1 },
    cheap: { name: "Cheap", line: "Back roads. Free couches.", legs: 4, gas: 55, sanity: -8, stops: 1 },
    scenic: { name: "Scenic", line: "Slow, pretty, many photos.", legs: 4, gas: 70, sanity: 2, stops: 1 }
  };

  MT.PACE = {
    chill: { name: "Chill", speed: 0.7, gas: 0.85, sanity: 1, car: 0.6, secs: 11 },
    normal: { name: "Normal", speed: 1, gas: 1, sanity: 0, car: 1, secs: 8 },
    push: { name: "Push", speed: 1.5, gas: 1.25, sanity: -5, car: 1.8, secs: 5.5 }
  };

  // Small towns you pass through, one per landscape, for the welcome signs.
  MT.TOWNS = {
    plains: { town: "Corncrib", pop: "1,204" }, hills: { town: "Maple Notch", pop: "3,310" },
    south: { town: "Possum Bend", pop: "912" }, desert: { town: "Dusty Gulch", pop: "418" },
    mountains: { town: "Elk Elbow", pop: "2,040" }, coast: { town: "Fogbank", pop: "1,530" }, lakes: { town: "Loon Lake", pop: "806" }
  };
  // Roadside stops. biome: where they appear (space-separated, "any" = everywhere). max: most times a life passes one.
  MT.STOPS = {
    avocado: { name: "The Giant Avocado", biome: "desert", max: 3, sign: "GIANT AVOCADO 2 MI" },
    motel: { name: "The Sleepy Pines Motel", biome: "any", max: 2, sign: "MOTEL · VACANCY · ICE" },
    diner: { name: "Dot's Diner", biome: "any", max: 2, sign: "PIE · COFFEE · PIE" },
    truckstop: { name: "Big Rig Oasis", biome: "plains desert hills south", max: 3, sign: "SHOWERS · JERKY · FAITH" },
    couch: { name: "Dev's couch", biome: "any", max: 1, sign: "Dev from college lives here. Probably." },
    yardsale: { name: "A yard sale", biome: "south hills plains lakes", max: 3, sign: "YARD SALE → EVERYTHING MUST GO" },
    lookout: { name: "Scenic lookout", biome: "hills mountains coast lakes", max: 3, sign: "SCENIC VIEW · 1/2 MI" },
    outlet: { name: "The outlet mall", biome: "hills south coast mountains", max: 3, sign: "OUTLETS · 40 STORES · NO CLOCKS" },
    cornmaze: { name: "The corn maze", biome: "plains hills", max: 3, sign: "WORLD'S 4TH BIGGEST CORN MAZE" },
    barnwedding: { name: "A barn wedding", biome: "south plains hills lakes", max: 3, sign: "JESS + TAYLOR → (it's today)" }
  };
  MT.stopsFor = function (biome) {
    return Object.keys(MT.STOPS).filter(function (k) {
      var b = MT.STOPS[k].biome; return b === "any" || b.split(" ").indexOf(biome) >= 0;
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
    ficus: { name: "Fake ficus", slots: 1, kind: "heavy", value: 0, joy: 0 },
    // City souvenirs (owner, Dec 10): each city hands you one in its winter. Each has one small perk while you own it.
    // perk: season {money, sanity, rent, life, payPct} each season end; leg {biome, sanity, car} each leg; stop {id, sanity}; chapter {chance, money}.
    yearbook: { name: "Your old yearbook", slots: 1, kind: "souvenir", value: 0, joy: 3, say: "+2 sanity a season", perk: { season: { sanity: 2 } } },
    totes: { name: "A tote bag of tote bags", slots: 1, kind: "souvenir", value: 5, joy: 1, say: "groceries $50 less", perk: { season: { life: -50 } } },
    mug: { name: "A lumpy handmade mug", slots: 1, kind: "souvenir", value: 15, joy: 3, say: "+5 sanity at diners", perk: { stop: { id: "diner", sanity: 5 } } },
    boots: { name: "Cowboy boots", slots: 1, kind: "souvenir", value: 60, joy: 2, say: "+6 sanity at weddings", perk: { stop: { id: "barnwedding", sanity: 6 } } },
    leafblower: { name: "A leaf blower", slots: 2, kind: "souvenir", value: 70, joy: 1, say: "neighbors pay you $60 a season", perk: { season: { money: 60 } } },
    crystal: { name: "The anti-lease crystal", slots: 1, kind: "souvenir", value: 30, joy: 2, say: "rent $50 less (landlords fear it)", perk: { season: { rent: -50 } } },
    lanyard: { name: "The good lanyard", slots: 1, kind: "souvenir", value: 10, joy: 2, say: "+10% pay", perk: { season: { payPct: 10 } } },
    generator: { name: "A generator with a bow on it", slots: 2, kind: "souvenir", value: 150, joy: 1, say: "+2 car every leg", perk: { leg: { car: 2 } } },
    canoe: { name: "A canoe", slots: 4, kind: "souvenir", value: 200, joy: 4, say: "+3 sanity on lake roads", perk: { leg: { biome: "lakes", sanity: 3 } } },
    skis: { name: "Skis", slots: 2, kind: "souvenir", value: 120, joy: 3, say: "+3 sanity on mountain roads", perk: { leg: { biome: "mountains", sanity: 3 } } },
    raincoat: { name: "The serious raincoat", slots: 1, kind: "souvenir", value: 90, joy: 2, say: "+3 sanity on the misty coast", perk: { leg: { biome: "coast", sanity: 3 } } },
    options: { name: "Stock options, framed", slots: 1, kind: "souvenir", value: 0, joy: 1, say: "might pay out big someday", perk: { chapter: { chance: 0.2, money: 2500 } } },
    starter: { name: "Gerald, the sourdough starter", slots: 1, kind: "souvenir", value: 0, joy: 4, say: "costs $10 a season, +3 sanity", perk: { season: { money: -10, sanity: 3 } } }
  };
  // Town games (owner, Dec 10): a bonus inside the Hangout (or at: another building), once a season. One per city.
  // lead: how it comes up in there. stay: the other choice there, when it isn't the Hangout.
  // art: the pictures the game needs, loaded with the city.
  MT.CITY_GAMES = {
    hometown: { game: "claw", name: "The claw machine", short: "Claw machine", lead: "There's a claw machine by the restrooms. It has been here since you were nine.", art: ["mini-claw", "sprite-claw", "sprite-plush", "sprite-alien", "sprite-duck", "sprite-retainer"] },
    collegeville: { game: "trivia", name: "Trivia night", short: "Trivia", lead: "Trivia night starts in five minutes, and every other team has a chant.", art: ["mini-trivia"] },
    brickport: { game: "darts", name: "Darts at the pub", short: "Darts", lead: "The dartboard in the back just opened up. A man named Declan is stretching.", art: ["mini-darts", "sprite-dartboard", "sprite-dart-1", "sprite-dart-2", "sprite-dart-3"] },
    rustwater: { game: "bowl", name: "League night bowling", short: "Bowling", lead: "It's league night at the lanes next door, and they're one bowler short.", art: ["mini-bowling", "sprite-pin", "sprite-ball"] },
    twangville: { game: "shot", name: "Salt, shot, lime", short: "Salt, shot, lime", lead: "A bachelorette party has lined up salt, a shot and a lime. They're waving you over.", art: ["mini-shot", "sprite-salt", "sprite-shotglass", "sprite-lime"] },
    sunsprawl: { game: "lawn", name: "Mow the stripes", short: "Mow the stripes", at: "odd", stay: "Look around the competition", lead: "The HOA president hands you a mower. The judges are already squinting.", art: ["mini-lawn", "sprite-mower", "sprite-gnome", "sprite-birdbath"] },
    drywells: { game: "gallery", name: "The shooting gallery", short: "Shooting gallery", lead: "Out back, past the pie case, there's an old shooting gallery. It still takes quarters.", art: ["mini-gallery", "sprite-tincan", "sprite-cactus", "sprite-tumbleweed"] },
    capitolflats: { game: "lanyard", name: "Untangle the lanyards", short: "Lanyards", lead: "Someone dumped a week of conference lanyards on the bar. They've become one lanyard.", art: ["mini-lanyard", "sprite-badge"] },
    saltair: { game: "storm", name: "Board up for the storm", short: "Board up", lead: "The radio says a storm's coming in. Everyone's heading home to board up.", art: ["mini-storm", "sprite-plywood"] },
    lakeshore: { game: "icefish", name: "Ice fishing", short: "Ice fishing", lead: "Your uncle is here, and he already has a bucket and two rods.", art: ["mini-icefish", "sprite-rod", "sprite-lure", "sprite-walleye", "sprite-perch", "sprite-boot", "sprite-thermos", "sprite-bobber"] },
    pinepeak: { game: "ski", name: "Ski the slalom", short: "Slalom", lead: "There's a slalom course right out the back door. Somebody left the gates up.", art: ["mini-ski", "sprite-skier", "sprite-gate", "sprite-pine", "sprite-crash"] },
    drizzleton: { game: "latte", name: "Latte art", short: "Latte art", lead: "The barista went on break and said you could try the machine. You, specifically.", art: ["mini-latte", "sprite-pitcher"] },
    startupbay: { game: "bingo", name: "Buzzword bingo", short: "Buzzword bingo", lead: "A founder is pitching in the back room. Someone slips you a bingo card.", art: ["mini-bingo", "pup-founder", "sprite-dab"] },
    nowherejunction: { game: "corn", name: "Cornhole at the gas station", short: "Cornhole", lead: "The regulars have the cornhole boards set up by the pumps.", art: ["mini-cornhole", "sprite-cornboard", "sprite-bag"] }
  };
  // Drive chatter (owner, Dec 10): who's in the car talks. {p} partner, {pet} pet, {f} a friend back home.
  // "me" lines work from you or your partner; "you" lines only make sense from the driver.
  MT.CHAT = {
    biome: {
      plains: ["I've counted 400 cows. I've named nine of them.", "Is this the same silo as an hour ago? Be honest.", "The sky is so big out here. It's a lot of sky."],
      hills: ["Every town here has a historic marker for a guy who slept somewhere.", "These hills are giving 'fall catalog.'", "That farm stand has nine kinds of cider and no prices."],
      south: ["It's 9 a.m. and the air is soup.", "Three churches, one gas station, a fireworks outlet. Perfect town.", "Somebody on the porch waved at us. I waved back too hard."],
      mountains: ["My ears just popped. Both of them. Separately.", "Runaway truck ramp. I hope I never understand that sign.", "If we lived up here I'd become a person who owns crampons."],
      coast: ["It's been misting for four hours. It's not raining. It's misting.", "Everyone out here has a kayak on their car. We have a mattress.", "That fog is just sitting on the road like it pays rent."],
      lakes: ["Another lake. I think the lakes here have lakes.", "I'd live in that cabin. I'd become a person who says 'the lake.'", "A sign for bait and espresso. Same store."],
      desert: ["Nothing for 80 miles. I love it. I'm scared.", "That cactus looked at me.", "The gas station had a sign that said LAST GAS. In capital letters."]
    },
    stop: {
      avocado: ["Giant Avocado. We are stopping. This is not a discussion.", "I need a picture with the avocado for the group chat."],
      motel: ["The Sleepy Pines. It's giving 'true crime podcast,' but in a cozy way.", "Free ice. Let's be honest, that's why we're stopping."],
      diner: ["Pie is a vegetable if it's rhubarb. That's science.", "Dot's Diner. I bet Dot has opinions. I bet Dot is right.",
              "Last time, the paper at Dot's asked if millennials are killing napkins. I took twelve napkins."],
      truckstop: ["They have showers and a whole aisle of jerky. That's a spa.", "I want one of those hats that says something about a lake I've never been to."],
      yardsale: ["A yard sale. We have no room. We're stopping.", "What if they have a lamp. What if it's THE lamp."],
      lookout: ["Scenic lookout. My phone is going to take a terrible picture of it.", "Let's stop. I want to look at something that isn't the dashboard.",
                "There's always a guy at the lookout holding his phone up, asking 'Can you hear me now?'"],
      outlet: ["Outlet mall. I don't need anything. I'm going to need something.", "I'm just going to look. Famous last words, written on a receipt."],
      cornmaze: ["A corn maze. We'd die in there. Let's go.", "Is a corn maze fun or a trap? Both? Let's find out."],
      barnwedding: ["A barn wedding. We don't know them. We could know them.", "There's a barn wedding up here. Do we crash it? I brought a nice shirt."]
    },
    radio: {
      talk: ["Is this guy still talking about his lawn?", "I want to call in. I don't have a question, I just want to be on."],
      song: ["Oh, I know this one. I don't know any of the words.", "This is the song from that summer. You know the one."],
      yours: ["THIS IS THE SONG. Turn it up. Turn it UP.", "We're not talking during this song. That's the rule."],
      news: ["Turn the news off, it's a road trip.", "Gas is up again? Gas is up every time they say it."],
      ad: ["Mattress sale. Everything must go. Including us, apparently.", "Who buys a cactus from a radio ad. Asking for me."],
      "static": ["Whatever this is, it's a vibe.", "It's static. It's still better than that ad."]
    },
    pet: {
      dog: ["Bark!", "(head out the window, ears flapping, living the dream)", "Wuff. (needs to pee, immediately)", "(licks the window, slowly)"],
      cat: ["Mrrrow.", "(stares at you in the mirror like you did this on purpose)", "(the yowl of a cat who has seen a cow)", "(silent judgment)"],
      fish: ["blub", "(sloshing intensifies)", "(Gary is fine. Gary is a fish.)"]
    },
    phone: ["did you make it yet??", "we went to the bar without you. it was bad. please come back", "you left a sock here. it's ours now", "sending a blurry photo of your old street. ok it's just a bus", "{f} cried at brunch. that was me. i'm {f}", "post a picture of the gas station. the weird one", "the new people in your old place have a rooster??", "how's the drive. how's the {pet}. in that order",
      // Easter eggs (owner, Dec 11): nods the right age will get. [line, from age, to age]; age 22 is 2008.
      "WAAASSSUUUP", ["still not over being #4 in your Top 8", 22, 30],
      ["is this dress blue and black or white and gold. answer fast. it's ruining brunch", 29, 30],
      "still mad they shut down the music site. i had 4,000 songs and 300 of them were the same song",
      ["remember the job offer they took back in 2008? i framed the email. it's in my bathroom", 24, 40],
      "my neighbor answers everything with 'As if.' i asked if he wanted a ride. 'As if.' he wanted a ride",
      "my dad said he'd 'look it up on the information superhighway.' he meant the phone book",
      "set my ringtone to the dial-up noise. my boss thinks i'm getting hacked",
      ["found my old flip phone. last text: 'wat r u doin 2nite.' it took 41 key presses", 27, 40]],
    you: ["The GPS says 'continue for 212 miles.' Okay. Bold.", "I should have peed at the last stop. I knew it.", "If I eat one more gas station pretzel I become the pretzel.", "Note to self: the plant does not need the AC on full.",
      "Found a burned CD under the seat. ROAD TRIP MIX 2003 (DO NOT SCRATCH). It's scratched.",
      "A billboard for a lawyer named Dale. The phone number is huge. Dale's face is bigger.",
      "A flashing sign says I'm the 1,000,000th driver. I didn't stop. I'm not falling for it again.",
      ["The kids in the next car are trading creatures over a link cable. Serious business back there.", 22, 28],
      ["My phone says my screen time is up 340% this week. Nobody asked, phone.", 32, 40]],
    push: ["Can we please go the speed limit. Any speed limit.", "I'm fine. My knuckles are just white for fashion."],
    // Said up front about whoever is in the car seat ({k} is a kid's name).
    kid: ["{k} wants to know if we're there yet. For the ninth time.", "{k} is asleep. Nobody breathe. Nobody change the song.",
          "{k} dropped the snack. The snack is gone forever. We mourn the snack.", "How is there a crayon in the cup holder. We don't own crayons.",
          "{k} named every cow we've passed. That one's Gary.", "We've heard the same kids' song eleven times. I know all the words. I am the words.",
          "{k} asked why the save button is a picture of a fridge magnet. I need to lie down."]
  };
  MT.SOUVENIRS = {
    hometown: ["yearbook", "Mom found your yearbook in the attic. She's not taking it back."],
    collegeville: ["couch", "The bar is closing for renovations. The couch is yours whether you want it or not."],
    brickport: ["totes", "Every store, museum and bank in Brickport gave you a free tote bag. You keep them in a tote bag."],
    rustwater: ["mug", "Your roommate's pottery class made you a mug. It's lumpy. It's perfect."],
    twangville: ["boots", "You went to so many bachelorette parties that someone left their boots at your place."],
    sunsprawl: ["leafblower", "Gary moved away and left you his leaf blower 'to keep the street's standards up.'"],
    drywells: ["crystal", "The crystal shop gave you the anti-lease crystal. Free with your third notarization."],
    capitolflats: ["lanyard", "Your agency upgraded your lanyard. You're 'mid-level' now, legally."],
    saltair: ["generator", "Your neighbor gave you a generator for your birthday. With a bow. In hurricane country, that's love."],
    lakeshore: ["canoe", "{partner|Your landlord} gave you the family canoe. It's huge. It's yours. It's an heirloom now."],
    pinepeak: ["skis", "Someone left their skis at the cabin in 2019. They're yours now, by cabin law."],
    drizzleton: ["raincoat", "You finally bought the serious raincoat. You'll never use an umbrella again."],
    startupbay: ["options", "Your stock options vested. You framed the certificate. It's worth $0 or $2 million."],
    nowherejunction: ["starter", "Dot at the gas station gave you a jar of sourdough starter named Gerald. He needs feeding."]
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
  // Partners and dates are in js/dates.js.
  // Kids (optional): two looks, named when they arrive. They grow from baby to toddler to kid between chapters.
  MT.KIDS = [
    { id: "k1", names: ["Milo", "Ezra", "June"] },
    { id: "k2", names: ["Hazel", "Theo", "Pip"] }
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

  // Who the passing people are: event id -> [puppet, name]. null means nobody new in the picture.
  // ---------- Easter eggs, pass 2 (owner, Dec 11): pictures that belong to certain years ----------
  // Each has the ages it shows up at (age 22 is 2008, age 40 is 2026).
  MT.inYears = function (range, age) { return !range || (age >= range[0] && age <= (range[1] || 99)); };
  // Someone from another decade, strolling down your street (one per town and year). still: they don't walk.
  MT.PASSERS = {
    "sprite-pass-jogger": [22, 40], "sprite-pass-wizard": [22, 30], "sprite-pass-snake": [22, 25], "sprite-pass-frosted": [22, 26],
    "sprite-pass-clips": [22, 26], "sprite-pass-bracelets": [22, 28], "sprite-pass-cd": [22, 25], "sprite-pass-bucket": [27, 29],
    "sprite-pass-plank": [24, 26, "still"], "sprite-pass-tee": [22, 40], "sprite-pass-holster": [22, 28]
  };
  // Things from your teenage bedroom that followed you from home to home, until you finally let them go. Two at a time:
  // one on the wall and one on the shelf or the floor. Each can be tapped (js/dates.js, MT.TOUCH).
  MT.DECOR = {
    wall: { "d-ship": [22, 26], "d-coderain": [22, 27], "d-milk": [22, 24], "d-boyband": [22, 25] },
    other: { "d-baby": [22, 24], "d-beanies": [22, 40], "d-trophies": [22, 40], "d-binder": [22, 30], "d-folder": [22, 24], "d-caps": [22, 25],
      "d-floppy": [22, 28], "d-wagon": [32, 40], "d-lan": [22, 26], "d-y2k": [22, 23] }
  };
  // Roadside landmarks that can turn up in any landscape.
  MT.MARKS_ANY = { "mark-any-dale": [22, 40], "mark-any-dig": [22, 40], "mark-any-rental": [24, 30], "mark-any-thrift": [27, 40] };
  // A small, steady number from a few words, so the same town in the same year always shows the same thing.
  MT.pick = function (list, words) {
    if (!list.length) return null;
    var h = 0, s = String(words); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    return list[Math.abs(h) % list.length];
  };
  MT.decorFor = function (city, age, moves) {
    function one(T, salt) { return MT.pick(Object.keys(T).filter(function (k) { return MT.inYears(T[k], age); }), city + moves + salt); }
    return [one(MT.DECOR.wall, "w"), one(MT.DECOR.other, "o")].filter(Boolean);
  };

  MT.FOLK = {
    ht_reunion: ["stranger", "The invite"], ss_hoa: ["buyer2", "The HOA"], ss_lawn: ["gary", "Gary"], ss_cookout: ["gary", "Gary"],
    dw_crystal: ["mystic", "The crystal shop"], dw_retreat: ["mystic", "The crystal shop"], dw_stars: ["mystic", "Everyone"],
    cf_lanyards: ["clerk", "The lanyard clerk"], sa_party: ["clerk", "The party store clerk"], ls_plunge: ["plunger", "The club president"],
    pp_gondola: ["trucker", "The gondola operator"], dz_umbrella: ["landlord", "The curator"], sb_robots: ["founder", "A bystander"], nj_ghost: ["buyer1", "A local"],
    st_avocado2: ["buyer3", "The tour guide"], st_diner: ["waitress", "The waitress"], st_diner2: ["waitress", "The waitress"],
    st_truckstop: ["trucker", "A trucker"], st_truckstop2: ["trucker", "A trucker"], st_couch: ["dev", "Dev"],
    st_yardsale: ["buyer2", "The seller"], st_yardsale2: ["buyer2", "The seller"], st_lookout2: ["tourist", "A dad with a camera"],
    st_outlet2: ["clerk", "The cashier"], st_cornmaze2: ["buyer3", "The scarecrow"], st_barn: ["bride", "The bride"], st_barn2: ["bride", "The bride"],
    cr_mural: ["gary", "Your neighbor"], kd_bake: ["buyer2", "The school"], m_manage: ["clerk", "Your employee"], cr_pottery: ["mystic", "The pottery teacher"],
    sx_flip: ["founder", "A guy from the gym"], sx_course2: ["buyer1", "A customer"],
    st_diner3: ["trucker", "The cook"], st_diner4: ["waitress", "The waitress"], st_barn3: ["bride", "The bride"],
    st_yardsale3: ["buyer2", "The seller"], rd_pawn: ["buyer1", "The pawn shop owner"], wk_holster: ["clerk", "Your coworker"]
  };
  MT.ENDINGS = {
    own: { name: "A place of your own", line: "Forty, a mortgage, and a drawer just for batteries." },
    roommates: { name: "Still renting", line: "Forty and the chore wheel still has your name on it. It's a nice chore wheel, at least." },
    bedroom: { name: "Back in your childhood bedroom", line: "The glow-in-the-dark stars still work. So do you, mostly." },
    burned: { name: "You have burned out", line: "Your friends drove you home. Your mom made soup. You'll be okay." },
    // By what you leaned toward (owner, Dec 10). Happy without money first, then the dark and funny ones.
    career: { name: "Loves the job", line: "You complained about every job for ten years. Then one of them turned out to be yours. You even like some of the meetings." },
    found: { name: "Found family", line: "You kept your friends through every move. Sunday dinner is at your place now, and nobody ever brings a fork." },
    family: { name: "Family life", line: "{partner} and you, a full kitchen and something always sticky. It's chaos. It's the good kind." },
    guitar: { name: "Finally learned the guitar", line: "You play in a band that plays one bar, every other Thursday. Eleven fans. You know them all by name." },
    known: { name: "Known by name", line: "You stayed long enough that the diner starts your order when you walk in. You're the regular now. You have a hook for your mug." },
    queenpin: { name: "The side hustle queenpin", line: "The oils, the closet, the cereal receipts. You run all of it now. Your business card just says 'Founder.' Of what? Yes." },
    cult: { name: "Wellness cult leader", line: "You don't have followers. You have a community. The community wears matching robes and pays monthly." },
    vanlife: { name: "Van life", line: "You sold almost everything and live in a van by the ocean. The plant rides up front. The Wi-Fi is a rumor." },
    abroad: { name: "Moved abroad with the cat", line: "A tiny apartment, a language you're bad at, and a cat who acts like this was all her idea." },
    culdesac: { name: "The minivan in the cul-de-sac", line: "A minivan, a basketball hoop and a group chat with the other parents. You swore this would never happen. It's great." },
    billionaire: { name: "The app that raised everyone's rent", line: "You're worth two billion dollars. Every other ending in this game is a little worse because of you. Your rent is $0." }
  };
})();
