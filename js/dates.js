/* Millennial Trail: who you can date. Each town has one person worth knowing, and they're always at the same place
 * in town (at: work | hang | odd). Seeing them is a bonus, once a season: it never uses up the season's outing.
 *   meet: the first hello. date: an evening out. ask: "will you come along?" (js/game.js datePerson)
 * Choices are written like events (js/events.js). step: true moves things along; partner: true makes it official.
 * Nobody is pushy and nobody is punished for staying single. A friend can become a partner too (fr_spark, events.js). */
(function () {
  "use strict";
  var MT = (window.MT = window.MT || {});

  MT.DATES = {
    hometown: { id: "p3", at: "odd", job: "delivers the mail",
      meet: ["{date} from tenth grade delivers the mail now, and still owes you a pencil. You're both hiding from the heat at the dead mall.",
        [["Ask for the pencil, with interest", { step: true, sanity: 4 }, "The interest is a pretzel on Friday. You accept the terms."],
         ["Wave and keep walking", { sanity: 1 }, "{date} waves back with a catalog that isn't addressed to either of you."]]],
      date: ["One pretzel, two straws, zero open stores. {date} knows which neighbors get weird packages.",
        [["Ride the kiddie train", { step: true, sanity: 6, money: -5 }, "You're both too tall for it. The train guy has seen worse."],
         ["Hear about the packages", { step: true, sanity: 5 }, "You'll never look at Mr. Dale's garage the same way."]]],
      ask: ["{date} has carried everyone else's mail out of this town for years. 'I've never filled out the form for me.'",
        [["Come with me", { partner: true, sanity: 10, lean: "people" }, "{date} fills out the change-of-address form in one try. Professionals."],
         ["Promise to write", { sanity: -1, lean: "roots" }, "You shake on it. At least you know it'll get delivered."]]] },

    collegeville: { id: "p2", at: "work", job: "runs the library desk",
      meet: ["{date} runs the library desk and has just waived your $0.40 fine with enormous ceremony.",
        [["Return the favor with coffee", { step: true, sanity: 4, money: -6 }, "You talk until the lights flick off. Then in the dark, quietly. It's a library."],
         ["Whisper thank you", { sanity: 1 }, "{date} whispers 'you're welcome.' It's the best part of your week."]]],
      date: ["{date} takes you to the basement stacks, where the university keeps every yearbook since 1922.",
        [["Rank the haircuts", { step: true, sanity: 6 }, "1978 wins. 1978 always wins."],
         ["Find the oldest overdue book", { step: true, sanity: 5 }, "It's yours. It's from the summer you were eleven."]]],
      ask: ["{date} stamps your hand with a due date. It's the day you move.",
        [["Ask to be renewed", { partner: true, sanity: 10, lean: "people" }, "Renewed indefinitely. There are no holds on this item."],
         ["Return yourself on time", { sanity: -1, lean: "roots" }, "You part as friends. You still get the newsletter."]]] },

    brickport: { id: "p4", at: "hang", job: "a bike messenger",
      meet: ["{date}, a bike messenger, carried a wedding cake up nine flights to this rooftop. Not one frosting rose out of place.",
        [["Buy that hero a drink", { step: true, sanity: 4, money: -18 }, "Eighteen dollars for one drink. You'd pay it again. You can't, but you would."],
         ["Clap politely", { sanity: 1 }, "{date} takes a bow and leaves down all nine flights."]]],
      date: ["{date} puts you on the handlebars. 'I know a dumpling place. It closes in six minutes.'",
        [["Hold on and scream", { step: true, sanity: 6 }, "You made it in five. You've never felt more alive, or more like luggage."],
         ["Suggest the bus", { step: true, sanity: 4, money: -6 }, "The bus gets there first. {date} will never forgive the bus."]]],
      ask: ["{date} can get anything anywhere in this city in twenty minutes. 'But I've never tried leaving it.'",
        [["Be the next delivery", { partner: true, sanity: 10, lean: "people" }, "{date} packs in one bag. It takes twenty minutes."],
         ["Wish each other green lights", { sanity: -1, lean: "roots" }, "You hear the bike bell all the way down the block."]]] },

    rustwater: { id: "p1", at: "odd", job: "a potter",
      meet: ["{date} has a kiln on the fourth floor of the Factory and just sold you a bowl that is definitely a plate.",
        [["Ask for a lesson", { step: true, sanity: 4, money: -15 }, "You make an ashtray. Neither of you smokes. It's a start."],
         ["Buy the plate", { money: -12, sanity: 1 }, "It holds soup for almost a minute."]]],
      date: ["{date} unlocks the old freight elevator. It stops between floors, like it does every Thursday.",
        [["Order a pizza to it", { step: true, sanity: 6, money: -14 }, "The delivery guy knows which hatch. You're not the first. You're the best."],
         ["Tell your whole life story", { step: true, sanity: 5 }, "By the time it moves, {date} knows about the recorder solo."]]],
      ask: ["{date} hands you a mug with your initials on it, plus a blank one. 'In case you want a set.'",
        [["Get the set", { partner: true, sanity: 10, lean: "people" }, "They don't match. They're perfect. So is the packing paper."],
         ["Take the one", { sanity: -1, lean: "roots" }, "You drink from it every morning for years."]]] },

    twangville: { id: "p5", at: "hang", job: "plays bass",
      meet: ["{date} plays bass in four bands, all of which are on tonight. Between sets you're the only one not in a sash.",
        [["Stay for all four sets", { step: true, sanity: 4, money: -20 }, "The last song's for 'the one without a sash.' That's you."],
         ["Tip the jar and go", { money: -5, sanity: 1 }, "{date} plays one note at you. It's a good note."]]],
      date: ["{date} knows a hot chicken place with five heat levels. The fifth one has a waiver.",
        [["Sign the waiver", { step: true, sanity: 6, money: -16 }, "You both cry. You hold hands, mostly for stability."],
         ["Order the mild", { step: true, sanity: 5, money: -16 }, "So does {date}. You've never respected anyone more."]]],
      ask: ["{date}'s bands have all broken up over a tambourine. 'I'm free. Like, really free.'",
        [["Start a band of two", { partner: true, sanity: 10, lean: "people" }, "The bass takes the back seat. It has seniority."],
         ["Keep it a duet for one night", { sanity: -1, lean: "roots" }, "There's a song about you now. It's a B-side. It's good."]]] },

    sunsprawl: { id: "p6", at: "odd", job: "a swim coach",
      meet: ["{date} coaches swimming and judges the Lawn Competition. Your lawn got a 2. The comments say 'bold.'",
        [["Appeal the ruling", { step: true, sanity: 4 }, "The appeal is heard over lemonade. You get a 3 and a phone number."],
         ["Accept your 2", { sanity: 1 }, "{date} blows the whistle. It's official. You're bold."]]],
      date: ["Night swim at the community pool. {date} has the key. The sign has fourteen rules.",
        [["Break rule nine", { step: true, sanity: 6 }, "Cannonball. {date} gives it an 8.5 and loses the half point on entry."],
         ["Just float", { step: true, sanity: 6, burnout: -2 }, "You look at stars for an hour. One's a drone. It counts."]]],
      ask: ["{date} is tired of teaching everyone else's kids to leave the deep end. 'What's it like where you're going?'",
        [["Come and find out", { partner: true, sanity: 10, lean: "people" }, "{date} blows the whistle. Everybody out of the suburbs."],
         ["Leave it at 8.5", { sanity: -1, lean: "roots" }, "Best score on the whole street. You frame it."]]] },

    drywells: { id: "p7", at: "odd", job: "a park ranger",
      meet: ["{date}, a park ranger, is in the Crystal Shop politely asking for one of the park's rocks back.",
        [["Offer to carry the rock", { step: true, sanity: 4 }, "It weighs sixty pounds. You carry it a mile. You'd do it again in a month."],
         ["Say the rock has good energy", { sanity: 1 }, "'It has my energy,' says {date}. 'I carried it up there.'"]]],
      date: ["{date} drives you out past the last light. There are more stars than you remembered there being.",
        [["Name a few", { step: true, sanity: 7 }, "You name one after a burrito. It's in the official log now."],
         ["Say nothing for an hour", { step: true, sanity: 6, burnout: -3 }, "First quiet you've heard since 2004. {date} passes the trail mix."]]],
      ask: ["{date} puts in for a transfer every year and tears it up every year. This one's still in one piece.",
        [["Ask them to mail it", { partner: true, sanity: 10, lean: "people" }, "There are parks everywhere, it turns out. That's the whole idea of them."],
         ["Leave only footprints", { sanity: -1, lean: "roots" }, "{date} tips the hat. You take only photos."]]] },

    capitolflats: { id: "p8", at: "odd", job: "does policy",
      meet: ["{date} is at the Lanyard Store comparing two identical lanyards. 'I do policy,' he sighs. 'Please don't ask.'",
        [["Ask", { step: true, sanity: 4 }, "It's bus schedules. He's right about all of it. You're riveted."],
         ["Nod, also in policy", { sanity: 1 }, "Neither of you knows what the other does. It's a kind of intimacy."]]],
      date: ["{date} gets you two tickets to a committee hearing. It's the hottest ticket in town. It's about sidewalks.",
        [["Pass notes the whole time", { step: true, sanity: 6 }, "A senator asks what's so funny. It's entered into the record."],
         ["Skip it for the paddle boats", { step: true, sanity: 6, money: -20 }, "He votes to table the sidewalks. The motion carries."]]],
      ask: ["{date} has drafted a two-page memo called 'Options for Us.' There's a chart. Option C is in bold.",
        [["Approve option C", { partner: true, sanity: 10, lean: "people" }, "He turns in the badge and keeps the lanyard. For personal use."],
         ["Send it back for comment", { sanity: -1, lean: "roots" }, "The comment period is still open, technically. It's a nice memo."]]] },

    saltair: { id: "p9", at: "hang", job: "shucks oysters",
      meet: ["{date} shucks oysters at the tiki bar and can do a dozen without looking. He's looking at you.",
        [["Ask how it's done", { step: true, sanity: 4, money: -12 }, "You shuck one oyster in nine minutes. He names it after you."],
         ["Order the fries", { money: -8, sanity: 1 }, "He slides you extra. 'For the non-oyster community.'"]]],
      date: ["{date} cooks on the beach in a pot older than both of you. A pelican has taken a seat.",
        [["Set a place for the pelican", { step: true, sanity: 6 }, "His name's Doug. He's a terrible guest. You have him back twice."],
         ["Guard the corn", { step: true, sanity: 6 }, "You lose two cobs and your hat. {date} laughs until he has to sit down."]]],
      ask: ["{date}'s lease on the shack ends when yours does. 'People eat everywhere, I hear.'",
        [["Come feed somewhere else", { partner: true, sanity: 10, lean: "people" }, "The pot rides up front with a seat belt. Doug follows you to the county line."],
         ["Leave on the high tide", { sanity: -1, lean: "roots" }, "He packs you a cooler. You eat well for a week and think about it for longer."]]] },

    lakeshore: { id: "p10", at: "work", job: "builds canoes",
      meet: ["{date} builds canoes, and has noticed you've been paddling yours backward.",
        [["Ask for a tow", { step: true, sanity: 4 }, "{date} tows you home at two miles an hour. You talk the whole way."],
         ["Claim it's on purpose", { sanity: 1 }, "'Scenic,' {date} says, kindly. You go in circles with dignity."]]],
      date: ["{date}'s family invites you to supper. It's forty cousins and one hot dish.",
        [["Learn every name", { step: true, sanity: 6 }, "Eleven are named Erik. This helps."],
         ["Hide out on the dock", { step: true, sanity: 6, burnout: -2 }, "{date} finds you and brings you a plate. The loons do their thing."]]],
      ask: ["{date} has built a two-seater, sanded it, and parked it on your lawn without a word. Around here that's a speech.",
        [["Get in", { partner: true, sanity: 10, lean: "people" }, "It's the smoothest thing you've ever sat in. 'Yep,' says {date}, crying."],
         ["Paddle one last lap", { sanity: -1, lean: "roots" }, "Forward, this time. {date} noticed."]]] },

    pinepeak: { id: "p11", at: "odd", job: "ski patrol",
      meet: ["The Gondola To Nowhere stops halfway. Also aboard: {date}, ski patrol, who has snacks and has been through this.",
        [["Share the snacks", { step: true, sanity: 4 }, "Two hours, one granola bar, zero regrets. He radios in to say 'no rush.'"],
         ["Study the emergency card", { sanity: 1 }, "It's a drawing of a man waving. You both wave."]]],
      date: ["{date} teaches you to ski on the bunny hill, where four-year-olds keep passing you.",
        [["Race one of them", { step: true, sanity: 6 }, "You lose to a kid named Brayden. {date} buys you consolation cocoa."],
         ["Ride down in the rescue sled", { step: true, sanity: 6 }, "Best way to see a mountain. He narrates the whole thing."]]],
      ask: ["{date} works three jobs and lives with eight people. 'I could be talked into a kitchen with a door.'",
        [["Offer him the door", { partner: true, sanity: 10, lean: "people" }, "Seven roommates help carry the skis. One of them cries. You never learned his name."],
         ["Say it on the last chair up", { sanity: -1, lean: "roots" }, "You ride to the top, say goodbye, and then have to ride down together. Awkward. Sweet."]]] },

    drizzleton: { id: "p12", at: "hang", job: "a barista",
      meet: ["{date}, behind the espresso bar, has written 'Sunshine' on your cup. That isn't your name. It isn't the weather, either.",
        [["Go by Sunshine from now on", { step: true, sanity: 4, money: -7 }, "It's on your library card by Thursday. {date} helped with the form."],
         ["Correct the spelling", { sanity: 1 }, "It now says 'Sunshyne.' You deserved that."]]],
      date: ["{date} takes you to the Umbrella Museum after hours. One of you has brought a flashlight and a list.",
        [["Open one indoors", { step: true, sanity: 6 }, "Nothing bad happens. A curator faints. Then nothing bad happens."],
         ["Walk home in the rain", { step: true, sanity: 6 }, "It's misting. You both admit it's raining. It's a big step."]]],
      ask: ["{date} has never lived anywhere you need sunglasses. 'I'd burn. But I'd be willing to burn.'",
        [["Pack the sunscreen", { partner: true, sanity: 10, lean: "people" }, "Factor 100. {date} waves at the rain through the back window until it stops."],
         ["One last cup, to go", { sanity: -1, lean: "roots" }, "It says 'Sunshine.' You keep the cup for eleven years."]]] },

    startupbay: { id: "p13", at: "odd", job: "fixes robots",
      meet: ["A delivery robot has followed you home twice. {date}, who fixes them, says it's never done that before.",
        [["Ask what it wants", { step: true, sanity: 4 }, "It wants to introduce you. It's been programmed badly, or extremely well."],
         ["Give it back gently", { sanity: 1 }, "It beeps once as it leaves. {date} translates: 'Sad.'"]]],
      date: ["{date} cooks you dinner with six robots. Four of them are on fire, a little.",
        [["Rescue the noodles", { step: true, sanity: 6 }, "You save the noodles and one robot. It's yours now. It's named Glenn."],
         ["Order in, by robot", { step: true, sanity: 5, money: -22 }, "It takes three hours and arrives with someone else's salad. Worth it."]]],
      ask: ["{date} got an offer for a lot of money to stay and make the robots faster. 'I'd rather make them nicer. Elsewhere.'",
        [["Nicer sounds better", { partner: true, sanity: 10, lean: "people" }, "Glenn waves from the curb until his battery goes. You cry about a robot."],
         ["Take the money, obviously", { sanity: -1, lean: "career" }, "{date} sends you a robot with cookies each year. It finds you every time."]]] },

    nowherejunction: { id: "p14", at: "hang", job: "owns the gas station",
      meet: ["{date} owns the gas station, the lunch counter and, he's just told you, the stoplight. He's proud of the stoplight.",
        [["Ask to see it change", { step: true, sanity: 4 }, "You watch four full cycles. It's better than most movies."],
         ["Compliment the pie", { money: -4, sanity: 1 }, "He gives you the recipe. It's 'pie.' That's all it says."]]],
      date: ["Saturday night. {date} turns off the station sign so you can see the whole prairie go purple.",
        [["Dance to the truck radio", { step: true, sanity: 7 }, "The only station is the farm report. You slow dance to soybeans."],
         ["Play checkers with bottle caps", { step: true, sanity: 6 }, "He's been undefeated since 1996. He lets you win. You both know."]]],
      ask: ["The population sign says 62. {date} painted a 60 on the back of it, 'just in case it's two of us going.'",
        [["Flip the sign", { partner: true, sanity: 10, lean: "people" }, "The whole town comes out to wave. It takes eleven seconds."],
         ["Leave it at 61", { sanity: -1, lean: "roots" }, "He flips the light to green for you and holds it there till you're out of sight."]]] }
  };
  // The people themselves. Names are suggestions: you can change your partner's once it's official.
  MT.PARTNERS = [
    { id: "p1", names: ["Alex", "Jordan", "Robin"] }, { id: "p2", names: ["Casey", "Sky", "Noor"] }, { id: "p3", names: ["Quinn", "Ginger", "Frankie"] },
    { id: "p4", names: ["Imani", "Nova", "Simone"] }, { id: "p5", names: ["Wade", "Cash", "Levi"] }, { id: "p6", names: ["Marisol", "Lina", "Carmen"] },
    { id: "p7", names: ["Xochi", "Ana", "Paloma"] }, { id: "p8", names: ["Nikhil", "Arjun", "Rohan"] }, { id: "p9", names: ["Marcus", "Andre", "Desmond"] },
    { id: "p10", names: ["Britt", "Ingrid", "Astrid"] }, { id: "p11", names: ["Kenji", "Ren", "Toshi"] }, { id: "p12", names: ["Juniper", "Maeve", "Wren"] },
    { id: "p13", names: ["Minji", "Yuna", "Hana"] }, { id: "p14", names: ["Hank", "Walt", "Otis"] }
  ];
  // The person in this town, and a date written out as an event.
  MT.dateIn = function (city) {
    var d = MT.DATES[city]; if (!d) return null;
    return { id: d.id, at: d.at, job: d.job, name: MT.PARTNERS.filter(function (p) { return p.id === d.id; })[0].names[0] };
  };
  MT.dateEvent = function (city, part) {
    var d = MT.DATES[city], x = d && d[part]; if (!x) return null;
    return { id: "dt_" + city + "_" + part, at: "date", who: "date", say: x[0], c: x[1] };
  };

  // ---------- Your things, when you tap them at home ----------
  // id: [what it does (glow | notes | wiggle | flicker | steam), the sound, lines...]
  MT.TOUCH = {
    mattress: ["wiggle", "box", "You lie down for one minute. It's been forty.", "It remembers your exact shape. It's the only one who does."],
    kitchenbox: ["wiggle", "box", "Pans, a garlic press and one lid that fits nothing.", "Still labeled KITCHEN. Still mostly cords."],
    records: ["notes", "strum", "Side A. The needle skips at the good part, like always.", "You own a record you've never played. It was the cover."],
    lamp: ["glow", "tick", "Click. Much better.", "Click."],
    books: ["wiggle", "tick", "You reread the first chapter. Again.", "There's a receipt in here from 2003, used as a bookmark."],
    quilt: ["wiggle", "tick", "Smells like Grandma's house. Cedar and one cough drop.", "One square used to be your baby blanket."],
    console: ["flicker", "star", "You blow into the controller port too, just to be safe. It works. Science.", "You beat level one. You've earned a nap."],
    poster: ["wiggle", "tick", "You straighten it. It un-straightens.", "You never saw that band. You've told people you did."],
    beanbag: ["wiggle", "box", "You sit down. You live here now.", "Getting up takes three tries and a grunt."],
    dresser: ["wiggle", "door", "The bottom drawer still sticks.", "You find twenty dollars. No, a takeout menu.",
      "Bottom drawer: a little egg-shaped pet on a keychain. It died in 1998. You still feel bad."],
    guitar: ["notes", "strum", "G, C, D. That's all you've got. That's most songs.", "You almost play the hard part."],
    couch: ["wiggle", "box", "Two quarters and a remote for a TV you don't own.", "It eats your phone. It gives it back."],
    tv: ["flicker", "tick", "Are you still watching? You were never watching.", "Six hundred shows. You pick the one you've seen nine times.",
          "A makeover show. A crowd outside a brand-new house yells 'Move that bus!' You're crying. Why are you crying?"],
    desk: ["wiggle", "tick", "You sit, open the laptop and reorganize the pens.", "The wobble's back. So is the folded napkin.", "There's tape over the laptop camera. You did Grandpa's too."],
    ficus: ["wiggle", "tick", "It drops one leaf, out of spite."],
    bike: ["wiggle", "tick", "Ding! Ding!", "You squeeze the tire. Flat. You'll fix it this weekend. Any weekend."],
    skis: ["wiggle", "tick", "They fall over. They were always going to."],
    leafblower: ["wiggle", "honk", "VRRRR. Somewhere, Gary lifts his head."],
    generator: ["wiggle", "honk", "It rumbles. The lights flicker. You feel ready for anything."],
    canoe: ["wiggle", "thump", "You sit in it, indoors. It's very calming."],
    crystal: ["glow", "star", "It hums. Or that's the fridge."],
    yearbook: ["wiggle", "tick", "'Have a great summer, stay cool.' You did neither."],
    boots: ["wiggle", "thump", "You try them on. You say 'howdy' to nobody."],
    yogamat: ["wiggle", "tick", "You unroll it. You roll it back up. Exercise."],
    espresso: ["steam", "tape", "Pshhhhh. It cost more than your car's last repair.", "Decaf. Who are you kidding."],
    airfryer: ["steam", "tick", "You air-fry one single fry. Crispy.", "Is there anything it can't do? Soup. It can't do soup."],
    mug: ["steam", "tick", "Lumpy. Warm. Yours."],
    starter: ["wiggle", "tick", "Gerald burps. He's doing great.", "You feed Gerald. He doesn't say thank you."],
    knife: ["wiggle", "tick", "It's so nice that you only use the other knife."],
    raincoat: ["wiggle", "tick", "It's dry out. You put it on anyway."],
    totes: ["wiggle", "tick", "A tote bag full of tote bags. It's totes all the way down."],
    lanyard: ["wiggle", "tick", "You put it on. You feel mid-level."],
    options: ["wiggle", "cash", "You check the value. Still somewhere between $0 and $2 million."],
    // Things from your teenage bedroom (easter eggs, js/data.js MT.DECOR).
    "d-ship": ["wiggle", "tick", "The ship poster from your teenage bedroom. Mom mailed it to you. You didn't ask.", "There was room on that door for two. You will die on this hill."],
    "d-coderain": ["wiggle", "tick", "You stare at the green code until you see a woman in a red dress. It's just the laundry.", "You took the blue pill. You're doing taxes."],
    "d-milk": ["wiggle", "tick", "A poster of someone with a milk mustache. You're lactose intolerant now. Growing up is a scam."],
    "d-boyband": ["notes", "strum", "You had a favorite. You still have a favorite.", "You used to kiss this poster goodnight. You hang it a little higher now."],
    "d-baby": ["flicker", "strum", "The dancing baby. It's still dancing. It never stopped.", "The baby is dancing faster now. Don't make eye contact."],
    "d-beanies": ["wiggle", "tick", "The tags are still on. They're your retirement plan. You check them like stocks."],
    "d-trophies": ["wiggle", "star", "Eleventh place, soccer, 1997. Every trophy says you showed up. You did."],
    "d-binder": ["wiggle", "tick", "Your trading card binder. The shiny one is still in the front. It's worth $3 now, and everything to you."],
    "d-folder": ["wiggle", "tick", "A rainbow leopard folder with dolphins on it. Inside: a note folded into a triangle. You don't open it."],
    "d-caps": ["wiggle", "tick", "Your milk caps and the metal slammer. You won these fair and square in fourth grade. Mostly."],
    "d-floppy": ["wiggle", "tick", "Floppy disks. One says HOMEWORK. One says DO NOT OPEN. You can't open either. Nothing can."],
    "d-wagon": ["glow", "tick", "You finally bought the old school computer you wanted as a kid. You died of dysentery in four minutes.", "The ox drowned fording the river. You have to start over. You've never been happier."],
    "d-lan": ["glow", "tick", "Three computers from the LAN party. Somewhere in there is a game you never finished.", "You hear a modem screech in your head. Then nothing."],
    "d-y2k": ["wiggle", "tick", "Mom sent you home with the Y2K supplies. The beans expire in 2003.", "You never know, Mom says. You know. It was fine."],
    _: ["wiggle", "tick", "Yep. That's yours."]
  };
  MT.TOUCH_PET = {
    cat: ["{pet} allows this. For now.", "Purrrrrr.", "{pet} headbutts your hand and takes full credit.", "One pat too many. {pet} bites you, lightly, with love.", "{pet} blinks slowly. In cat, that's a sonnet."],
    dog: ["{pet} has never been happier. {pet} says that every time.", "Belly. Belly now. Belly forever.", "{pet} brings you a sock. It's yours. It's wet.", "The tail knocks over a lamp. Worth it.", "Who's good? It's {pet}. It was always {pet}."],
    fish: ["blub", "{pet} does a lap. That's the whole trick. It's a good trick.", "{pet} looks at you. Then, as if for the first time, looks at you.", "You tap the glass. {pet} taps back."]
  };
  MT.TOUCH_PLANT = { watered: "Glug glug. {plant} stands up a little straighter.", wet: "{plant} has had enough to drink this season.", sad: "{plant} gives you a look." };
  MT.TOUCH_FOLKS = {
    you: ["You do a little stretch. Something clicks.", "You check your phone. It's you, in the reflection."],
    partner: ["{partner} steals your blanket and calls it 'ours.'", "{partner} looks up and smiles like it's the first day.", "{partner} asks what's for dinner. You were about to ask that."],
    friend: ["{name} raises an eyebrow. That's the whole bit.", "{name} owes you eleven dollars and won't make eye contact.", "High five. A good one. You both look at your hands."],
    mom: ["Mom asks if you're eating.", "Mom says you look tired, and hands you a sandwich.",
      "Mom asks you to look at the printer. It's been 'doing a thing' since Easter.",
      "Mom calls from the next room: she's fallen and she can't reach the remote. It's in her hand.",
      "Mom forwards you an email: 'Send this to 10 people or your plants die.' She sent it to 10 people.",
      "The cookie jar has a sticky note: 'This kitchen uses cookies. Accept all?' You accept all.",
      "The Y2K water jugs are still in the basement. 'You never know,' Mom says."],
    kid: ["{name} shows you a rock.", "{name} laughs at your face for a full minute."],
    other: ["You're both being very normal about this."]
  };
})();
