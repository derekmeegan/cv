import type { Next, Thing } from "@/types/year";

/**
 * What ended in 2026, in order of how long we had waited; and what we are still
 * waiting for, in order of when it should be over. Written in the last days of
 * the year. Everything in it was checked against whoever did it, measured it or
 * decided it, who are named first under each. The pictures are made by
 * scripts/year/pictures.py.
 */

export const DONE: Thing[] = [
  {
    id: "swim",
    name: "A swim for help",
    wait: "10 hours",
    years: 0.00114,
    before:
      "A mother and her three children went out on the water and were swept away.",
    line: "The eldest, a boy of 13, swam about four hours for help. All four of them lived.",
    when: "January 30, 2026",
    day: "2026-01-30",
    where: "Geographe Bay, Western Australia",
    what: [
      "They had a kayak and some paddleboards, and the sea got rough. The mother told her eldest to try for the shore. The kayak was taking on water, so he left it and swam, about two and a half miles (4 km), for around four hours. Then he ran more than a mile to a phone.",
      "The other three, in life jackets, held on to a paddleboard. They sang and told jokes until the sun went down and the waves got big. They were found from the air at half past eight, nine miles out (14 km), and volunteers brought them in by boat. The Royal Humane Society of Australasia gave the boy its highest medal.",
    ],
    careful:
      "Ten hours is the police count, from when they went in to when the last three were found. The reports name him; he is a child, so this page does not.",
    sources: [
      {
        title: "Emergency call - Quindalup rescue",
        by: "Western Australia Police Force",
        url: "https://www.wa.gov.au/government/announcements/emergency-call-quindalup-rescue",
        on: "February 12, 2026",
        first: true,
      },
      {
        title: "Clarke Medal",
        by: "Royal Humane Society of Australasia",
        url: "https://www.rhsa.org.au/clarke-medal",
        on: "read December 30, 2026",
        first: true,
      },
      {
        title:
          "Boy swims 2.5 miles to save mom, siblings swept out to sea: “Superhuman”",
        by: "CBS News and Associated Press",
        url: "https://www.cbsnews.com/news/boy-swims-hours-save-mom-siblings-swept-out-sea-superhuman/",
        on: "February 3, 2026",
      },
      {
        title:
          "Boy, 13, makes ‘superhuman’ swim to save family swept out to sea off Australia coast",
        by: "ABC News, at RNZ",
        url: "https://www.rnz.co.nz/news/world/585773/boy-13-makes-superhuman-swim-to-save-family-swept-out-to-sea-off-australia-coast",
        on: "February 3, 2026",
      },
    ],
    picture: {
      shows:
        "A beach at sunset, footprints in the sand, and a low wave coming in from a wide, calm bay",
      credit: "Hossen27",
      licence: "Public domain",
      page: "https://commons.wikimedia.org/wiki/File:Geographe_bay_sunset_hossen27.jpg",
      note: "This is the same bay, on a calm evening years before.",
      sky: {
        top: [0.13, 0.145, 0.2],
        low: [0.23, 0.21, 0.25],
      },
      night: 1,
    },
  },
  {
    id: "shot",
    name: "The shot that prevents HIV",
    wait: "17 months",
    years: 1.4,
    before:
      "Poorer countries usually wait five to ten years for a cheap copy of a new drug.",
    line: "Two shots a year keep HIV out, and a $40-a-year copy is already in Zambia.",
    when: "November 25, 2026",
    day: "2026-11-25",
    where: "Zambia",
    what: [
      "Lenacapavir is an injection, twice a year, that keeps HIV out. In a trial in South Africa and Uganda, none of the 2,134 young women who were given it caught the virus. The United States approved it for this in June 2025. Its maker, Gilead, had already let six other companies copy it for 120 poorer countries.",
      "One of them, Dr. Reddy’s of Hyderabad, had its copy approved after 16 months, at $40 a year, and the first of it was in Zambia within a month. When the first drugs that stop AIDS went on sale in 1995, price kept them out of Africa for years. UNAIDS estimates that 12 million people there died because of it.",
    ],
    careful:
      "It prevents HIV; it is not a vaccine, and it cures nobody. The copy is for poorer countries only, there is not enough of it yet, and the pills that start it off still come from Gilead. By one estimate, cuts to HIV aid could mean 4 to 10 million more infections by 2030.",
    then: "More than 189,000 people have had a first dose of the original. The plan is to send out four times as much in 2027.",
    sources: [
      {
        title:
          "First Deliveries of Generic Lenacapavir for HIV Prevention Arrive in Countries",
        by: "The Global Fund",
        url: "https://www.theglobalfund.org/en/news/2026/2026-11-25-first-deliveries-generic-lenacapavir-hiv-prevention-arrive/",
        on: "November 25, 2026",
        first: true,
      },
      {
        title:
          "U.S. FDA approves first generic injectable lenacapavir for HIV prevention",
        by: "Unitaid",
        url: "https://unitaid.org/news-blog/u-s-fda-approves-first-generic-injectable-lenacapavir-for-hiv-prevention/",
        on: "November 2, 2026",
        first: true,
      },
      {
        title:
          "A historic year for HIV prevention. A dangerous year for HIV funding",
        by: "Bhekisisa, in TimesLIVE",
        url: "https://www.timeslive.co.za/news/south-africa/2026-12-02-world-aids-day-a-historic-year-for-hiv-prevention-a-dangerous-year-for-hiv-funding/",
        on: "December 2, 2026",
      },
      {
        title:
          "Long-Acting HIV Medicines and the Pandemic Inequality Cycle: Rethinking Access",
        by: "New England Journal of Medicine",
        url: "https://doi.org/10.1056/NEJMms2412286",
        on: "December 2024",
      },
    ],
    picture: {
      shows:
        "A syringe with a green collar, its needle standing in the rubber cap of a small glass vial",
      credit: "NIAID",
      licence: "CC BY 2.0",
      licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
      page: "https://commons.wikimedia.org/wiki/File:Syringe_and_Vaccine_(14329622976).jpg",
      note: "A vial of vaccine, photographed in 2014. It is not the new shot.",
      sky: {
        top: [0.925, 0.92, 0.925],
        low: [0.93, 0.915, 0.9],
      },
      night: 0,
    },
  },
  {
    id: "voice",
    name: "Casey Harrell’s voice",
    wait: "About 2 years",
    years: 2,
    before:
      "ALS took Casey Harrell’s speech while his daughter was still learning hers.",
    line: "He has since said 1,960,163 words, through an implant in his brain.",
    when: "Counted and published June 15, 2026",
    day: "2026-06-15",
    where: "California, United States",
    what: [
      "ALS stops the brain from moving the body, the mouth included. In July 2023 surgeons put four small sets of electrodes into the part of his brain that moves the mouth. When he tries to say a word, a computer reads the signals, shows the word and can say it in a voice made like his old one.",
      "On its second day he spoke to his daughter, who was dressed as a cheetah. “I’m looking for a cheetah,” he said. They had hardly been able to talk for about two years. Now he uses it at home, with no researcher there. He reads bedtime stories with it and, at his request, it can play a sad trombone.",
    ],
    careful:
      "He is one man in a trial, joined by cables to a cart of computers, and the disease itself is not treated. His first words came in 2023: what was new in 2026 was the count, and that it had kept working at home for nearly two years.",
    then: "He would like it to be ordinary. “I do not want to be special any longer,” he writes.",
    some: {
      birds: 7954,
      are: "all of us in 2021",
    },
    sources: [
      {
        title:
          "Long-term independent use of an intracortical brain–computer interface for speech and cursor control",
        by: "Nature Medicine",
        url: "https://www.nature.com/articles/s41591-026-04414-6",
        on: "June 15, 2026",
        first: true,
      },
      {
        title: "Living life through a brain-computer interface",
        by: "Casey Harrell and Nicholas Card, Springer Nature Research Communities",
        url: "https://communities.springernature.com/posts/living-life-through-a-brain-computer-interface-223d2ee9-5491-4929-91cf-306d6429eeab",
        on: "June 15, 2026",
        first: true,
      },
      {
        title:
          "Brain-to-Speech Tech Good Enough for Everyday Use Debuts in a Man with ALS",
        by: "Scientific American",
        url: "https://www.scientificamerican.com/article/brain-to-speech-tech-good-enough-for-everyday-use-debuts-in-a-man-with-als/",
        on: "August 2024",
      },
    ],
    picture: {
      shows: "A cheetah sitting up in dry grass and looking straight at us.",
      credit: "Alexander Klink",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:Namibia_Otjiwarongo_Cheetah_Conservation_Fund_Cheetah_Sitting.jpg",
      note: "Not him, of course: a cheetah in Namibia. His daughter was dressed as one on the day he could speak to his family again.",
      sky: {
        top: [0.075, 0.05, 0.03],
        low: [0.12, 0.078, 0.042],
      },
      night: 1,
    },
  },
  {
    id: "deep",
    name: "Something five miles down",
    wait: "Still waiting",
    years: 4.3,
    before:
      "In 2022 something pale drifted past a camera more than five miles down.",
    line: "The experts have looked. Nobody knows what it is.",
    when: "March 3, 2026",
    day: "2026-03-03",
    where: "The trenches off Japan",
    what: [
      "In August and September 2022 a ship took cameras and a small submarine to the trenches off Japan. Twice they filmed the same kind of animal, pale and slow, gliding down to the sea floor. One of the two was more than 5.6 miles (9,100 meters) under the surface.",
      "The scientists showed the film to other specialists. Some thought of a sea slug, though the deepest one we know of lives less than half as far down. Some thought of a sea cucumber, though it does not swim like one. So nobody can say if it is closer kin to a snail or to a starfish.",
    ],
    careful:
      "None has been caught, and film alone may never settle it. It may turn out to be an odd member of a family we know well.",
    then: "To be sure, somebody will have to go back down and bring one up.",
    some: {
      birds: 8021,
      are: "all of us in 2022",
    },
    sources: [
      {
        title:
          "Faunal biodiversity of the lower abyssal and hadal zones of the Japan, Ryukyu and Izu-Ogasawara trenches (NW Pacific Ocean; 4534-9775 m)",
        by: "Jamieson and others, Biodiversity Data Journal",
        url: "https://bdj.pensoft.net/article/182172/",
        on: "March 3, 2026",
        first: true,
      },
      {
        title:
          "New study unveils rich biodiversity in Japan’s deepest ocean trenches, featuring record-breaking discoveries and an unidentified “mystery” species",
        by: "Pensoft, on EurekAlert",
        url: "https://www.eurekalert.org/news-releases/1123088",
        on: "April 7, 2026",
      },
    ],
    picture: {
      shows:
        "A pale blue animal with long arms like leaves, gliding over a dark sea floor",
      credit: "Jamieson and others, 2026",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://bdj.pensoft.net/article/182172/",
      note: "This is the animal itself, from the film. The letter that marked the picture has been taken out, and a strip of sea floor added at the bottom.",
      sky: {
        top: [0.12, 0.16, 0.19],
        low: [0.16, 0.18, 0.2],
      },
      night: 1,
    },
  },
  {
    id: "caught",
    name: "The vaccines children missed",
    wait: "6 years",
    years: 6,
    before:
      "In 2020, 23 million children missed their basic vaccines. In 2021 it was 25 million.",
    line: "By this March, 21 million children had been given vaccines they had missed.",
    when: "March 31, 2026, counted in December",
    day: "2026-03-31",
    where: "36 countries, from Afghanistan to Zambia",
    what: [
      "When COVID-19 came, some clinics stopped vaccinating and some families stayed away. In 2023 the Big Catch-Up began: health workers in 36 countries went looking for children who had missed their vaccines as babies and were now between one and five. About 14.3 million of them had never had one before.",
      "It ended on March 31, 2026. The target was 21 million children, and in April the count stood at 18.3 million, with the last months still to be counted. The final count, published on December 17, is 21 million. Gavi, which helped to pay for it, calls it the largest international effort of its kind ever.",
    ],
    careful:
      "Most of the doses were given in 2025, and the numbers are the countries’ own, unverified. In 2025, 13.5 million babies still got no vaccine at all.",
    then: "Keeping it up. At least 26 of the 36 countries now have a schedule for children who are late; before, 7 did.",
    some: {
      birds: 7887,
      are: "all of us in 2020",
    },
    sources: [
      {
        title:
          "Delivering on immunization recovery: Big Catch-Up results, lessons and way forward",
        by: "World Health Organization, UNICEF and Gavi",
        url: "https://www.who.int/publications/i/item/9789240127050",
        on: "December 17, 2026",
        first: true,
      },
      {
        title:
          "Largest catch-up initiative delivers over 100 million childhood vaccinations",
        by: "World Health Organization, UNICEF and Gavi",
        url: "https://www.who.int/news/item/24-04-2026-largest-catch-up-initiative-delivers-over-100-million-childhood-vaccinations",
        on: "April 24, 2026",
        first: true,
      },
      {
        title:
          "COVID-19 pandemic leads to major backsliding on childhood vaccinations",
        by: "World Health Organization and UNICEF",
        url: "https://www.who.int/news/item/15-07-2021-covid-19-pandemic-leads-to-major-backsliding-on-childhood-vaccinations-new-who-unicef-data-shows",
        on: "July 15, 2021",
        first: true,
      },
      {
        title: "Immunization coverage",
        by: "World Health Organization",
        url: "https://www.who.int/news-room/fact-sheets/detail/immunization-coverage",
        on: "July 15, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "A nurse in a white coat, her eyes on a small bottle she is holding up, draws a vaccine into a syringe; a colleague stands behind her",
      credit: "Pete Lewis / Department for International Development",
      licence: "CC BY 2.0",
      licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
      page: "https://www.flickr.com/photos/dfid/5815109845/",
      note: "A nurse getting a measles vaccine ready at a health center in Merawi, Ethiopia, in 2011, before this catch-up. Ethiopia was one of the 36 countries. White has been added below.",
      sky: {
        top: [0.93, 0.925, 0.915],
        low: [0.955, 0.95, 0.945],
      },
      night: 0,
    },
  },
  {
    id: "none",
    name: "Cervical cancer, in England",
    wait: "18 years",
    years: 17.8,
    before:
      "In 2008, schools in England began giving girls a vaccine against cervical cancer.",
    line: "From 2020 to 2024, nobody in England died of it in her early twenties.",
    when: "June 17, 2026, for the years 2020 to 2024",
    day: "2026-06-17",
    where: "England",
    what: [
      "Nearly all cervical cancer comes from a virus, HPV, and the vaccine works best on people who haven’t met it yet. So it is given at 12 or 13, and then there is nothing to do but wait. In those five years about 23 women aged 20 to 24 would have been expected to die of it. None did.",
      "That hadn’t happened in any five years on record. Researchers at Queen Mary University of London counted the deaths in England year by year, and published what they found in June 2026. They think the vaccine had already saved about 200 lives there by the end of 2024, all of them young women.",
    ],
    careful:
      "This is one age group in one country, and it was always rare to die of it so young. The vaccine doesn’t stop every type of the virus, so screening still matters, and only three in four girls in England now have it by 15, down from nearly nine in ten.",
    then: "England, Scotland and Wales want to have all but ended cervical cancer by 2040.",
    some: {
      birds: 6844,
      are: "all of us in 2008",
    },
    sources: [
      {
        title:
          "Cervical cancer mortality trends following HPV vaccination in England, 2001–24",
        by: "Peter Sasieni and Milena Falcaro, The Lancet",
        url: "https://pubmed.ncbi.nlm.nih.gov/42309117/",
        on: "June 17, 2026",
        first: true,
      },
      {
        title:
          "HPV vaccination coverage in adolescents in England: 2024 to 2025",
        by: "UK Health Security Agency",
        url: "https://www.gov.uk/government/statistics/human-papillomavirus-hpv-vaccine-coverage-in-england-2024-to-2025/human-papillomavirus-hpv-vaccination-coverage-in-adolescents-in-england-2024-to-2025",
        on: "January 29, 2026",
        first: true,
      },
      {
        title:
          "New data shows the HPV vaccine is saving lives from cervical cancer",
        by: "Cancer Research UK",
        url: "https://news.cancerresearchuk.org/2026/06/18/new-data-shows-the-hpv-vaccine-is-saving-lives-from-cervical-cancer/",
        on: "June 18, 2026",
      },
      {
        title:
          "WHO Director-General bestows posthumous award on the late Henrietta Lacks",
        by: "World Health Organization",
        url: "https://www.who.int/news/item/13-10-2021-who-director-general-bestows-posthumous-award-on-the-late-henrietta-lacks",
        on: "October 13, 2021",
      },
    ],
    picture: {
      shows:
        "One human cell under a microscope: a dark blue nucleus, with red threads spreading from it on every side and green tips at the edges",
      credit:
        "Melanie Barzik, National Institute on Deafness and Other Communication Disorders, NIH",
      licence: "Public domain",
      licenceUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      page: "https://www.flickr.com/photos/nihgov/42111492701/",
      note: "A cell of this cancer. It descends from cells taken in 1951 from Henrietta Lacks, who died of it that year at 31. Nobody asked her. The vaccine was developed with cells like this one. Black has been added below it.",
      sky: {
        top: [0.012, 0.018, 0.014],
        low: [0.012, 0.018, 0.014],
      },
      night: 1,
    },
  },
  {
    id: "seas",
    name: "A law for the high seas",
    wait: "22 years",
    years: 21.6,
    before:
      "Nearly half our planet belongs to no country. In 2004 we began to talk of protecting it.",
    line: "In January, the law to protect the high seas came into force.",
    when: "January 17, 2026",
    day: "2026-01-17",
    where: "The high seas",
    what: [
      "The high seas begin where every country’s waters end. Nobody owns them, and less than 1 percent of them is protected, partly because there was no common way to do it. The United Nations first sat down to talk about that in June 2004. What came of it has been law since January 17, 2026.",
      "Its members can now set up protected areas out there together. They have to work out what a new activity would do to the sea before it starts, and share what is found in the genes of the things that live in it. By the end of December, 137 countries and the European Union had joined.",
    ],
    careful:
      "Nothing is protected under it yet: the members have to meet and choose the places first. The United States has signed but not joined, and Russia has not signed.",
    then: "The members meet for the first time from January 11 to 22, 2027, in New York.",
    some: {
      birds: 6503,
      are: "all of us in 2004",
    },
    sources: [
      {
        title: "BBNJ Agreement",
        by: "United Nations",
        url: "https://www.un.org/bbnjagreement/en",
        on: "December 30, 2026",
        first: true,
      },
      {
        title: "BBNJ Agreement: History",
        by: "United Nations",
        url: "https://www.un.org/bbnjagreement/en/bbnj-agreement/history",
        on: "December 30, 2026",
        first: true,
      },
      {
        title: "Status of the agreement: who has signed and who has joined",
        by: "United Nations Treaty Collection",
        url: "https://treaties.un.org/pages/ViewDetails.aspx?src=TREATY&mtdsg_no=XXI-10&chapter=21&clang=_en",
        on: "December 30, 2026",
        first: true,
      },
      {
        title:
          "The High Seas Treaty Is Now in Force. What Will It Take to Make It Work?",
        by: "World Resources Institute",
        url: "https://www.wri.org/insights/high-seas-treaty-explainer",
        on: "December 15, 2026",
      },
    ],
    picture: {
      shows:
        "The whole Earth, nearly all of it blue ocean under swirls of white cloud",
      credit: "NASA EPIC Team",
      licence: "Free to use, with credit",
      licenceUrl: "https://epic.gsfc.nasa.gov/about",
      page: "https://epic.gsfc.nasa.gov/?date=2026-01-17",
      note: "The Pacific side of the Earth on January 17, 2026, the day the treaty came into force, from 885,000 miles away. Black space has been added around it.",
      sky: {
        top: [0.004, 0.006, 0.01],
        low: [0.006, 0.008, 0.014],
      },
      night: 1,
    },
  },
  {
    id: "bridge",
    name: "A bridge for mountain lions",
    wait: "24 years",
    years: 24.4,
    before: "A freeway had the mountain lions of Los Angeles all but trapped.",
    line: "In December we opened a bridge for them. A week later a coyote walked across.",
    when: "December 2, 2026",
    day: "2026-12-02",
    where: "Agoura Hills, California",
    what: [
      "The mountains beside Los Angeles are an island for a lion, with freeways and houses on one side and the Pacific on the other. The Park Service began to follow them in July 2002. A dozen or so grown ones live there, and some have bred with their own family. Since 2002, 34 have been killed on the roads there.",
      "The bridge carries soil and wild plants over ten lanes of freeway. About 170,000 vehicles a day go under it. At 4:03 in the morning on December 9, cameras caught a coyote on it, going south. Two minutes later it was at the other end. Two deer came up at rush hour, to look.",
    ],
    careful:
      "No mountain lion has been reported crossing it yet, though one has been seen close by. Coyotes had probably walked over it before the cameras were all up.",
    then: "The Park Service will watch it for years, to see if the lions cross and find mates who are not their cousins.",
    some: {
      birds: 6338,
      are: "all of us in 2002",
    },
    sources: [
      {
        title:
          "National Park Service Documents Complete Wildlife Crossing at Wallis Annenberg Wildlife Crossing",
        by: "National Park Service",
        url: "https://www.nps.gov/samo/learn/news/national-park-service-documents-complete-wildlife-crossing-at-wallis-annenberg-wildlife-crossing.htm",
        on: "December 17, 2026",
        first: true,
      },
      {
        title:
          "California opens world’s largest wildlife crossing, delivering on Governor Newsom’s promise to build more, faster",
        by: "Governor of California",
        url: "https://www.gov.ca.gov/2026/12/03/california-opens-worlds-largest-wildlife-crossing-delivering-on-governor-newsoms-promise-to-build-more-faster/",
        on: "December 3, 2026",
        first: true,
      },
      {
        title: "Puma Profiles",
        by: "National Park Service",
        url: "https://www.nps.gov/samo/learn/nature/puma-profiles.htm",
        on: "read December 30, 2026",
        first: true,
      },
      {
        title: "Lions in the Santa Monica Mountains",
        by: "National Park Service",
        url: "https://www.nps.gov/samo/learn/nature/pumapage.htm",
        on: "read December 30, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "The face of a mountain lion at night, very close, with yellow eyes and a pink nose, looking up",
      credit: "National Park Service",
      licence: "Public domain",
      licenceUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      page: "https://www.flickr.com/photos/santamonicamtns/50974896117/",
      note: "This is P-22. He somehow crossed two freeways to live beneath the Hollywood sign, on his own, and died in 2022, four years too early for the bridge. The black above and below has been added.",
      sky: {
        top: [0.03, 0.03, 0.032],
        low: [0.036, 0.036, 0.038],
      },
      night: 1,
    },
  },
  {
    id: "half",
    name: "Cape Verde at the World Cup",
    wait: "26 years",
    years: 26.18,
    before:
      "A country of half a million people, half a bird, first tried for a World Cup in 2000.",
    line: "In June Cape Verde got there, and drew with Spain, who went on to win it.",
    when: "June 15, 2026",
    day: "2026-06-15",
    where: "Atlanta, Georgia",
    what: [
      "Cape Verde is a group of islands off West Africa. Its first qualifier, on April 9, 2000, was a scoreless draw with Algeria. The seventh try was the one that worked. On June 15, in Atlanta, its first match at a World Cup was against Spain. Nobody scored: the goalkeeper, Vozinha, who is 40, made seven saves.",
      "Two more draws made it the smallest country ever to reach the knockout rounds, where it lost to Argentina, 3–2, after extra time. So it met both of the teams that played the final, and neither could beat it in ninety minutes. “We are small,” Vozinha said, “but we have big hearts and we are fighters.”",
    ],
    careful:
      "It was a draw, and this was the first World Cup with 48 teams, so there was more room to get in and to go through.",
    some: {
      birds: 6172,
      are: "all of us in 2000",
    },
    sources: [
      {
        title:
          "Spain crowned FIFA World Cup 2026™ Champions in New York New Jersey",
        by: "FIFA",
        url: "https://inside.fifa.com/organisation/news/spain-crowned-world-cup-2026-champions-new-york-new-jersey",
        on: "July 19, 2026",
        first: true,
      },
      {
        title: "Cape Verde Islands: List of International Matches",
        by: "Rec.Sport.Soccer Statistics Foundation",
        url: "https://www.rsssf.org/tablesk/kaapv-intres.html",
        on: "February 12, 2026",
      },
      {
        title: "World Cup 2026",
        by: "Rec.Sport.Soccer Statistics Foundation",
        url: "https://www.rsssf.org/tables/2026f.html",
        on: "September 21, 2026",
      },
      {
        title:
          "Cape Verde break record as smallest nation to reach World Cup knockouts",
        by: "Associated Press and Al Jazeera",
        url: "https://www.aljazeera.com/sports/2026/6/27/cape-verde-break-record-as-smallest-nation-to-reach-world-cup-knockouts",
        on: "June 27, 2026",
      },
    ],
    picture: {
      shows:
        "Vozinha, Cape Verde’s goalkeeper, a man with short curly hair and a beard, in a yellow shirt with the number 1, on bright green grass",
      credit: "Petsbikes",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:Vozinha_Fifa_World_Cup_2026_Saudia_Arabia_vs_Cabo_Verde.jpg",
      note: "This is June 26, at the match with Saudi Arabia, the last of the three draws.",
      sky: {
        top: [0.13, 0.29, 0.09],
        low: [0.25, 0.44, 0.13],
      },
      night: 1,
    },
  },
  {
    id: "walk",
    name: "The long walk home",
    wait: "28 years",
    years: 28.003,
    before:
      "In 1998 a man set out from the foot of Chile to walk home to Hull, in England.",
    line: "In November he got there. His mother said, “Where have you been?”",
    when: "November 2, 2026",
    day: "2026-11-02",
    where: "Hull, England",
    what: [
      "Karl Bushby was 29, with two rules: no transport of any kind could move him forward, and he could not go home until he had walked there. He crossed the Bering Strait on moving ice. When no way was open on land he swam: the Caspian Sea, and then the English Channel. It came to about 31,000 miles (50,000 km).",
      "He had thought it might take twelve years. Money, visas and a pandemic stopped him for years at a time; he flew away to wait, and always went back to the exact spot. His son was 8 when he left, and was waiting in the garden, aged 36. Karl met his granddaughter, who is 12, for the first time.",
    ],
    careful:
      "He was not walking for all of those 28 years. His son has said that he is proud of him, and that growing up without him was difficult.",
    then: "At 57 he has to live in his mother’s basement. Werner Herzog is making a documentary about the walk.",
    some: {
      birds: 6007,
      are: "all of us in 1998",
    },
    sources: [
      {
        title: "Let’s give Karl a Hull welcome home",
        by: "Hull City Council",
        url: "https://news.hull.gov.uk/26/10/2026/lets-give-karl-a-hull-welcome-home/",
        on: "October 26, 2026",
        first: true,
      },
      {
        title:
          "Karl Bushby embraces emotional mother as he completes his 28-year, 31,000-mile walk around world",
        by: "Associated Press, at CTV News",
        url: "https://www.ctvnews.ca/lifestyle/article/karl-bushby-embraces-emotional-mother-as-he-completes-his-28-year-31000-mile-walk-around-world/",
        on: "November 2, 2026",
      },
      {
        title:
          "Adventurer Karl Bushby’s mum asks ‘where have you been’ after 28-year walk ends",
        by: "Press Association, at The Irish News",
        url: "https://www.irishnews.com/news/uk/adventurer-karl-bushbys-mum-asks-where-have-you-been-after-28-year-walk-ends-G7M5GVPYQRJ7HGZOIEVMLM4ZHA/",
        on: "November 2, 2026",
      },
      {
        title:
          "Karl Bushby Reaches Mother’s House, Ending 28-Year Journey Around the World",
        by: "ExplorersWeb",
        url: "https://explorersweb.com/karl-bushby-is-home-after-28-years-on-the-road/",
        on: "November 2, 2026",
      },
    ],
    picture: {
      shows:
        "Karl Bushby, a man with fair hair and a short gray beard, in a dark jacket, with his hand on the shoulder of a woman with long red hair",
      credit: "Hullian111",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:Karl_Bushby,_Kingston_upon_Hull_Nov26.jpg",
      note: "In Hull, on the day he got home.",
      sky: {
        top: [0.055, 0.06, 0.07],
        low: [0.045, 0.047, 0.055],
      },
      night: 1,
    },
  },
  {
    id: "mines",
    name: "The mines in Croatia",
    wait: "30 years",
    years: 30.1,
    before:
      "The war in Croatia ended in 1995. The mines it left went on killing.",
    line: "This year the last known minefield was declared clear.",
    when: "February 27, 2026",
    day: "2026-02-27",
    where: "Croatia",
    what: [
      "Mines were laid along the front lines from 1991. When the fighting stopped nobody knew where they all were. The first guess, a very rough one, was a million of them over 5,000 square miles (13,000 km²). Since 1996 they have killed 208 people, and 41 of those were clearing them.",
      "It took almost 30 years and about 1.2 billion euros. People with detectors, machines and dogs went over nearly 340 square miles (876 km²) and took out almost 107,000 mines, and 470,000 other things that had not gone off. The last piece, less than a square mile of Lika, was cleared by the end of 2025 and certified this year.",
    ],
    careful:
      "Those are the minefields Croatia knows of. A stray mine can still turn up. That same winter Estonia, Latvia, Lithuania, Finland and Poland left the treaty that bans such mines, in fear of Russia.",
    then: "Bosnia, next door, is still clearing. About 1.6 percent of it may still be mined.",
    some: {
      birds: 5759,
      are: "all of us in 1995",
    },
    sources: [
      {
        title: "Protuminsko djelovanje (Mine action)",
        by: "Civil Protection Directorate, Croatian Ministry of the Interior",
        url: "https://civilna-zastita.gov.hr/razminiranje/89",
        on: "2026",
        first: true,
      },
      {
        title:
          "Izvješće o provedbi Plana protuminskog djelovanja za 2025. godinu (Report on mine clearing in 2025)",
        by: "Government of Croatia, to its parliament",
        url: "https://www.sabor.hr/sites/default/files/uploads/sabor/2026-02-26/151006/IZV_PROTUMINSKO_2025.pdf",
        on: "February 26, 2026",
        first: true,
      },
      {
        title: "Croatia Declares Former Mined Areas Safe Once Again",
        by: "Anti-Personnel Mine Ban Convention",
        url: "https://www.apminebanconvention.org/en/news/article/croatia-declares-mined-areas-safe-once-again",
        on: "March 9, 2026",
        first: true,
      },
      {
        title:
          "Croatia finally landmine-free 30 years after war, but wounds remain",
        by: "AFP",
        url: "https://www.freemalaysiatoday.com/category/world/2026/04/07/croatia-finally-landmine-free-30-years-after-war-but-wounds-remain",
        on: "April 7, 2026",
      },
      {
        title: "Countries Leave Mine Ban Treaty",
        by: "Jeff Abramson, Arms Control Today",
        url: "https://www.armscontrol.org/act/2026-01/news/countries-leave-mine-ban-treaty",
        on: "January 2026",
      },
    ],
    picture: {
      shows:
        "A white sign on a post in a sunlit green meadow, with a red triangle, a skull and the words NE PRILAZITE, do not approach",
      credit: "Falk2",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:K00_033_Minenwarnung.jpg",
      note: "Taken near Lička Jesenica in May 2003, while the ground around it was still being cleared.",
      sky: {
        top: [0.05, 0.07, 0.05],
        low: [0.05, 0.07, 0.05],
      },
      night: 1,
    },
  },
  {
    id: "kakapo",
    name: "The kākāpō",
    wait: "31 years",
    years: 30.6,
    before: "In 1995 there were 51 of these parrots left in the world.",
    line: "Now there are 325.",
    when: "September 1, 2026",
    day: "2026-09-01",
    where: "Islands in the south of New Zealand",
    what: [
      "The kākāpō is a big green parrot that cannot fly. It lived all over New Zealand until people came, and brought rats, cats and stoats. The last ones were moved to islands, and still the number fell, to 51 birds in 1995. Only 20 of those were female.",
      "They breed only in some years, and before this one they had not bred for four. This season ninety chicks grew up, a record. In the early days it took sixteen years to raise that many. The last time there were more than 300 kākāpō may have been 75 years ago.",
    ],
    careful:
      "They are still critically endangered. Many eggs never hatch, and every bird wears a small transmitter so that people can look after it.",
    then: "They could breed again in 2028. A few of this year’s chicks will be the first to go unnamed, as people begin to step back.",
    some: {
      birds: 5759,
      are: "all of us in 1995",
    },
    sources: [
      {
        title: "Kākāpō population reaches new milestone",
        by: "Department of Conservation, New Zealand",
        url: "https://www.doc.govt.nz/news/media-releases/2026-media-releases/kakapo-population-reaches-new-milestone/",
        on: "September 1, 2026",
        first: true,
      },
      {
        title: "Kākāpō Recovery",
        by: "Department of Conservation, New Zealand",
        url: "https://www.doc.govt.nz/our-work/kakapo-recovery/",
        first: true,
      },
      {
        title: "History: Kākāpō Recovery",
        by: "Department of Conservation, New Zealand",
        url: "https://www.doc.govt.nz/our-work/kakapo-recovery/what-we-do/history/",
        first: true,
      },
    ],
    picture: {
      shows:
        "A round, mossy green parrot with a pale blue beak, sitting among long leaves at night",
      credit: "Chris Birmingham, Department of Conservation",
      licence: "CC BY 2.0",
      licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
      page: "https://commons.wikimedia.org/wiki/File:Kakapo_Sirocco_1.jpg",
      note: "This is Sirocco, on Maud Island in 2012. He is not one of this year’s chicks.",
      sky: {
        top: [0.03, 0.05, 0.022],
        low: [0.035, 0.055, 0.022],
      },
      night: 1,
    },
  },
  {
    id: "pill",
    name: "Pancreatic cancer",
    wait: "38 years",
    years: 38.3,
    before:
      "In 1988 we found what drives most pancreatic cancers. No drug could stop it.",
    line: "A pill now slows it. In the trial, those on it lived nearly twice as long.",
    when: "August 26, 2026",
    day: "2026-08-26",
    where: "United States",
    what: [
      "Nearly all pancreatic cancers are driven by a protein called RAS that is stuck switched on. It is small and smooth, with no obvious place for a drug to hold, and for decades it was known as undruggable. Daraxonrasib gets around that. It first sticks to another protein in the cell, and the pair then shuts RAS down.",
      "It was tested in a trial of 500 people whose cancer had spread and who had already had one treatment. Half of those on the pill lived at least 13.2 months, against 6.7 on chemotherapy. A later count made it 12.4. The United States approved it on August 26, 2026, as Rasonque, and the European Union on November 16.",
    ],
    careful:
      "It is not a cure: it buys months, and most people get a rash, diarrhea or a sore mouth. The first drug against any RAS came in 2021, for some lung cancers.",
    then: "Trials now under way ask whether it does more as the first treatment, or after surgery.",
    some: {
      birds: 5142,
      are: "all of us in 1988",
    },
    sources: [
      {
        title:
          "FDA approves daraxonrasib for metastatic pancreatic adenocarcinoma",
        by: "US Food and Drug Administration",
        url: "https://www.fda.gov/drugs/cancer-approvals/fda-approves-daraxonrasib-metastatic-pancreatic-adenocarcinoma",
        on: "August 26, 2026",
        first: true,
      },
      {
        title: "Rasonque",
        by: "European Medicines Agency",
        url: "https://www.ema.europa.eu/en/medicines/human/EPAR/rasonque",
        on: "November 16, 2026",
        first: true,
      },
      {
        title:
          "Most human carcinomas of the exocrine pancreas contain mutant c-K-ras genes",
        by: "Almoguera and others, Cell",
        url: "https://pubmed.ncbi.nlm.nih.gov/2453289/",
        on: "May 20, 1988",
        first: true,
      },
      {
        title: "Taking on the RAS Challenge",
        by: "US National Cancer Institute",
        url: "https://www.cancer.gov/news-events/cancer-currents-blog/2026/taking-on-ras-challenge",
        on: "October 8, 2026",
      },
    ],
    picture: {
      shows: "An open hand against a blue wall, holding two capsules.",
      credit: "Curpharar",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:A_person_having_two_capsules_at_home.jpg",
      note: "Not this medicine, and not a patient in the trial. The real ones are blue tablets: two of the larger size make a day’s dose.",
      sky: {
        top: [0.055, 0.1, 0.145],
        low: [0.09, 0.15, 0.21],
      },
      night: 1,
    },
  },
  {
    id: "fly",
    name: "The wiring of a fly",
    wait: "40 years",
    years: 39.8,
    before:
      "The only grown animal whose whole wiring we knew was a worm, with 302 nerve cells.",
    line: "Now we have a fly’s: 166,700 nerve cells, and how they connect.",
    when: "September 3, 2026",
    day: "2026-09-03",
    where: "Virginia, and Cambridge in England",
    what: [
      "In 1986 four people in Cambridge published the wiring of a tiny worm, all 302 nerve cells of it. It had taken more than ten years. A fruit fly’s brain came in 2024, without the cord that works its legs. This year two teams did all of it: a female in June, a male in September.",
      "The male’s nervous system was cut into very thin slices and photographed with an electron microscope. Computers put the pictures together and people checked them, which would have taken one person 44 years. The result is 166,700 nerve cells of 11,710 kinds, with 125 million connections, and anyone can look at it.",
    ],
    careful:
      "It is the wiring of one fly, like a map of the roads without the traffic. It does not tell us what a fly thinks, and it is not a fly in a computer.",
    then: "Two small see-through fish. They have backbones, like us.",
    some: {
      birds: 4958,
      are: "all of us in 1986",
    },
    sources: [
      {
        title:
          "Completing the Connectome: How Pursuing a Map of the Fly Brain Rewired Neuroscience",
        by: "Howard Hughes Medical Institute",
        url: "https://www.hhmi.org/news/scientists-complete-full-map-fruit-fly-brain-connectome",
        on: "September 3, 2026",
        first: true,
      },
      {
        title:
          "First complete connectome of male fly central nervous system allows for unprecedented male-female brain comparison",
        by: "MRC Laboratory of Molecular Biology",
        url: "https://mrclmb.ac.uk/news-events/articles/first-complete-connectome-of-male-fly-central-nervous-system-allows-for-unprecedented-male-female-brain-comparison/",
        on: "September 3, 2026",
        first: true,
      },
      {
        title:
          "Distributed control circuits across a brain-and-cord connectome",
        by: "Nature",
        url: "https://www.nature.com/articles/s41586-026-10735-w",
        on: "June 8, 2026",
        first: true,
      },
      {
        title:
          "A connectomics milestone: Mapping the complete male fruit fly brain",
        by: "Google Research",
        url: "https://research.google/blog/a-connectomics-milestone-mapping-the-complete-male-fruit-fly-brain/",
        on: "September 3, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "A fly’s brain from the front, two wide lobes like eyes, made of thousands of tangled threads in bright colors",
      credit:
        "FlyEM Project Team at HHMI Janelia, the Cambridge Connectomics Group and Google Research",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://male-cns.janelia.org/media/",
      note: "Drawn by a computer from the microscope’s pictures, with one cell of each of the 11,710 kinds. The colors are added, and so is some of the black.",
      sky: {
        top: [0.004, 0.004, 0.006],
        low: [0.006, 0.006, 0.01],
      },
      night: 1,
    },
  },
  {
    id: "voyager",
    name: "Voyager 1",
    wait: "49 years",
    years: 49.2,
    before: "Voyager 1 left Earth in September 1977 and has not stopped since.",
    line: "In November it got as far as light goes in one day.",
    when: "November 18, 2026",
    day: "2026-11-18",
    where: "16.1 billion miles from Earth",
    what: [
      "On November 18 Voyager 1 was 16.1 billion miles away, which is as far as light travels in 24 hours. Nothing else we have made has gone so far. Light passing us is at the Moon in 1.3 seconds and at Neptune in about four hours. To reach Voyager it has to go on for another 20.",
      "A hello now takes a day to get there, and the answer another day to come back. Four days before, its data had stopped. The engineers went back to notes from 45 years ago, mended it from here, and on December 19 its science started coming in again.",
    ],
    careful:
      "A light-day is a measure we made up, and there is nothing out there to mark it. The next star is more than 1,500 light-days away, and Voyager is not headed for it.",
    then: "It should have the power to keep its instruments going until at least its 50th birthday, on September 5.",
    some: {
      birds: 4218,
      are: "all of us in 1977",
    },
    sources: [
      {
        title:
          "NASA’s Voyager 1 Makes History Reaching One Light-Day From Earth",
        by: "NASA",
        url: "https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/",
        on: "November 19, 2026",
        first: true,
      },
      {
        title: "Voyager 1: What Is a Light-Day",
        by: "NASA",
        url: "https://science.nasa.gov/mission/voyager/voyager-1/voyager-1-what-is-a-light-day/",
        first: true,
      },
      {
        title: "NASA’s Voyager 1 Returns Science Data to Earth Again",
        by: "NASA",
        url: "https://science.nasa.gov/blogs/voyager/2026/12/22/nasas-voyager-1-returns-science-data-to-earth-again/",
        on: "December 22, 2026",
        first: true,
      },
      {
        title: "Voyager 1",
        by: "NASA",
        url: "https://science.nasa.gov/mission/voyager/voyager-1/",
        first: true,
      },
    ],
    picture: {
      shows:
        "A black and white photograph of a rocket climbing on a tall column of white fire, with smoke spreading out below it",
      credit: "NASA/JPL-Caltech/KSC",
      licence: "Not under copyright in the US",
      licenceUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      page: "https://images.nasa.gov/details/PIA21746",
      note: "This is Voyager 1 leaving Florida on September 5, 1977. Nobody can take a picture of it where it is now.",
      sky: {
        top: [0.2, 0.2, 0.205],
        low: [0.13, 0.13, 0.135],
      },
      night: 1,
    },
  },
  {
    id: "seven",
    name: "Surviving cancer",
    wait: "About 50 years",
    years: 50,
    before:
      "In the mid-1970s, half of Americans diagnosed with cancer were alive five years later.",
    line: "Now seven in ten are.",
    when: "January 13, 2026",
    day: "2026-01-13",
    where: "United States",
    what: [
      "The American Cancer Society counts this every year. Of Americans found to have cancer between 2015 and 2021, 70 percent lived at least five more years. For those found to have it between 1975 and 1977 it was 49 percent. Children with leukemia have gone from 50 percent to 89.",
      "The society puts it down to less smoking, finding cancers earlier and better treatment. Lately the biggest gains have been in the hardest cases. Since the mid-1990s five-year survival with myeloma has gone from 32 to 62 percent, and with cancer that had already spread from 17 to 35.",
    ],
    careful:
      "This is the United States only, and it compares people with cancer to others of the same age. Some of the gain comes from finding cancers earlier, including some that would never have done harm, and for cancer of the pancreas the figure is still 13 percent. The society says that further progress is “threatened by proposed federal cuts to cancer research and health insurance.”",
    some: {
      birds: 4144,
      are: "all of us in 1976",
    },
    sources: [
      {
        title: "Cancer statistics, 2026",
        by: "American Cancer Society, in CA: A Cancer Journal for Clinicians",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12798275/",
        on: "January 13, 2026",
        first: true,
      },
      {
        title:
          "ACS Report Shows 5-Year Survival for All Cancers Combined Has Reached 70%",
        by: "The ASCO Post",
        url: "https://www.ascopost.com/articles/2026/02-february/acs-report-shows-5-year-survival-rate-for-all-cancers-combined-has-reached-70/",
        on: "February 2026",
      },
    ],
    picture: {
      shows:
        "A small birthday cake with strawberries in a dark room, its six candles lit.",
      credit: "Douglas Paul Perkins",
      licence: "Public domain",
      page: "https://commons.wikimedia.org/wiki/File:Cake_in_the_dark.jpg",
      note: "Not a picture of a patient. Five candles for five more years and, as Americans like to do, one to grow on.",
      sky: {
        top: [0.03, 0.022, 0.018],
        low: [0.05, 0.034, 0.026],
      },
      night: 1,
    },
  },
  {
    id: "blue",
    name: "Antarctic blue whales",
    wait: "Over 50 years",
    years: 53,
    before:
      "There were once 200,000 Antarctic blue whales. By 1973 we had killed all but about 400.",
    line: "Now there are about 4,000.",
    when: "November 5, 2026",
    day: "2026-11-05",
    where: "The Southern Ocean",
    what: [
      "They are the largest animals known, and no whale was hunted as hard. Killing them was banned in 1964, but Soviet ships carried on illegally for about ten more years. After the last reported catch, in 1973, about 418 were left of the 206,000 or so there had been.",
      "A study led by the University of Washington, published in November, put together the old catch records, counts made from ships and photographs of single whales. It estimates 4,018 of them, growing by about 4.5 percent a year. A mother has one calf every two or three years, so it is slow.",
    ],
    careful:
      "It is a model’s best estimate, for 2024, and the true number could be anywhere from about 1,900 to 8,400. That is still only about 2 percent of what there were.",
    then: "At best it will take them more than a century to get back to what they were. Whether they will is an open question.",
    some: {
      birds: 3921,
      are: "all of us in 1973",
    },
    sources: [
      {
        title:
          "Critically Endangered Antarctic blue whales are increasing but still far from pre-whaling levels",
        by: "Zoe Rand and others, Endangered Species Research",
        url: "https://www.int-res.com/journals/esr/articles/esr01557",
        on: "November 5, 2026",
        first: true,
      },
      {
        title:
          "As Antarctic blue whales advance along the road to recovery, continued oversight is key",
        by: "University of Washington",
        url: "https://www.washington.edu/news/2026/11/05/as-antarctic-blue-whales-advance-along-the-road-to-recovery-continued-oversight-is-key/",
        on: "November 5, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "A blue whale from the air, whole, from its pale green head to its tail, in dark water",
      credit: "NOAA Photo Library",
      licence: "CC BY 2.0",
      licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
      page: "https://www.flickr.com/photos/noaaphotolib/5187320081/",
      note: "A blue whale, but not an Antarctic one, and an older photograph. It has been given a quarter turn, to stand the whale upright.",
      sky: {
        top: [0.045, 0.1, 0.118],
        low: [0.05, 0.115, 0.135],
      },
      night: 1,
    },
  },
  {
    id: "moon",
    name: "The Moon",
    wait: "53 years",
    years: 53.3,
    before: "The last time anyone went to the Moon was December 1972.",
    line: "In April, four of us went back.",
    when: "April 1 to 10, 2026",
    day: "2026-04-10",
    where: "Around the far side of the Moon",
    what: [
      "Reid Wiseman, Victor Glover, Christina Koch and Jeremy Hansen left Florida on April 1, went around the far side of the Moon on the 6th, and were home on the 10th. At 252,756 miles they were farther from Earth than anyone has ever been. Koch is the first woman to go there, Glover the first person of color and Hansen, from Canada, the first who is not American.",
      "For about forty minutes nobody could reach them. They watched the Earth go down behind the Moon, and the Moon hide the Sun for nearly an hour, and saw six flashes in the dark where meteoroids hit the ground.",
    ],
    careful:
      "They flew around it. They did not land: that is planned for 2028.",
    then: "Another crew goes up in 2027, to practice docking with the ships that are meant to land.",
    some: {
      birds: 3845,
      are: "all of us in 1972",
    },
    sources: [
      {
        title:
          "NASA Welcomes Record-Setting Artemis II Moonfarers Back to Earth",
        by: "NASA",
        url: "https://www.nasa.gov/news-release/nasa-welcomes-record-setting-artemis-ii-moonfarers-back-to-earth/",
        on: "April 10, 2026",
        first: true,
      },
      {
        title: "Artemis II Flight Day 6: Crew Wraps Historic Lunar Flyby",
        by: "NASA",
        url: "https://www.nasa.gov/blogs/missions/2026/04/06/artemis-ii-flight-day-6-crew-wraps-historic-lunar-flyby/",
        on: "April 6, 2026",
        first: true,
      },
      {
        title: "Moonwalkers",
        by: "NASA",
        url: "https://science.nasa.gov/moon/moon-walkers/",
        first: true,
      },
      {
        title: "Our Artemis III Crew",
        by: "NASA",
        url: "https://www.nasa.gov/our-artemis-iii-crew/",
        on: "June 9, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "The Earth, partly lit, going down behind the cratered edge of the Moon",
      credit: "NASA",
      licence: "Not under copyright in the US",
      licenceUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      page: "https://images.nasa.gov/details/art002e009287",
      sky: {
        top: [0.012, 0.014, 0.03],
        low: [0.015, 0.017, 0.032],
      },
      night: 1,
    },
  },
  {
    id: "toki",
    name: "The crested ibis",
    wait: "56 years",
    years: 56.3,
    before:
      "In 1970 the last wild crested ibis on Japan’s main island was caught, to save its kind.",
    line: "On May 31, eight were set free on the peninsula where it was caught.",
    when: "May 31, 2026",
    day: "2026-05-31",
    where: "Hakui, on the Noto peninsula, Japan",
    what: [
      "They called it Nori. It was taken from Noto to the island of Sado in the hope of chicks, and it died the next year. In 1981 the last five wild birds on Sado were caught too, and in 2003 the last ibis born wild in Japan died.",
      "The ibises of today descend from birds that China gave. Since 2008 they have lived wild on Sado again, nearly 500 of them. In May the lids came off eight wooden crates on Noto while about 600 people watched, chosen from more than 3,000 who had asked to come. Nineteen more birds followed in June and October.",
    ],
    careful:
      "The 27 were raised by people, and two of them have died. Wild ibises from Sado had already been visiting the main island for years.",
    then: "More are due at Izumo in 2027. The hope is for chicks born wild on the main island by around 2030.",
    some: {
      birds: 3695,
      are: "all of us in 1970",
    },
    sources: [
      {
        title: "Crested ibis (in Japanese)",
        by: "Ministry of the Environment, Japan",
        url: "https://www.env.go.jp/nature/kisho/hogozoushoku/toki.html",
        on: "Read on December 30, 2026",
        first: true,
      },
      {
        title: "Where the crested ibises on Honshu are (in Japanese)",
        by: "Ministry of the Environment, Japan",
        url: "https://www.env.go.jp/page_00490.html",
        on: "December 16, 2026",
        first: true,
      },
      {
        title: "History of the crested ibis (in Japanese)",
        by: "Ishikawa Prefecture",
        url: "https://www.pref.ishikawa.jp/sizen/toki/toki/history.html",
        on: "Read on December 30, 2026",
        first: true,
      },
      {
        title:
          "8 Japanese crested ibises released into wild in 1st Honshu release as part of government programme",
        by: "The Yomiuri Shimbun, at Asia News Network",
        url: "https://asianews.network/8-japanese-crested-ibises-released-into-wild-in-1st-honshu-release-as-part-of-government-programme/",
        on: "June 2, 2026",
      },
    ],
    picture: {
      shows:
        "A crested ibis on a branch, white, with a red face and a long bill that curves down",
      credit: "desertnaturalist, iNaturalist",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://www.inaturalist.org/observations/290357062",
      note: "The same kind of bird, but not one of those set free on Noto. This one was photographed in Henan, China, in May 2025.",
      sky: {
        top: [0.055, 0.062, 0.055],
        low: [0.05, 0.058, 0.05],
      },
      night: 1,
    },
  },
  {
    id: "whales",
    name: "The birth of a sperm whale",
    wait: "60 years",
    years: 60,
    before:
      "In all that time, scientists had watched one sperm whale being born.",
    line: "Then they filmed eleven whales lifting a newborn up to breathe.",
    when: "Filmed July 8, 2023, published March 26, 2026",
    day: "2026-03-26",
    where: "Off Dominica, in the Caribbean",
    what: [
      "On July 8, 2023, a research boat came on eleven sperm whales bunched together near the surface, not as lively as usual. The scientists put up two drones. Then one of the whales, known to them as Rounder, began to give birth. It took 34 minutes. Her mother was there, and so was her daughter.",
      "A newborn sperm whale sinks. Within a minute the others were lifting this one, and for about three hours they took turns holding it up at the surface. Roughly half of them were not directly related to its mother. A year later the calf was seen again, with the other young whales of the group.",
    ],
    careful:
      "The birth was in 2023; the two studies of it came out in March. Whaling ships had reported whales holding up a newborn before, and other kinds of whale do it too.",
    then: "Sperm whales call to each other in patterns of clicks, and these changed at the key moments. The team is still going through it all.",
    some: {
      birds: 3404,
      are: "all of us in 1966",
    },
    sources: [
      {
        title:
          "Description of a collaborative sperm whale birth and shifts in coda vocal styles during key events",
        by: "Scientific Reports",
        url: "https://www.nature.com/articles/s41598-025-27438-3",
        on: "March 26, 2026",
        first: true,
      },
      {
        title:
          "Cooperation by non-kin during birth underpins sperm whale social complexity",
        by: "Science",
        url: "https://europepmc.org/article/MED/41886580",
        on: "March 26, 2026",
        first: true,
      },
      {
        title: "Scientists watch sperm whales work as a team to assist a birth",
        by: "NPR",
        url: "https://www.npr.org/2026/03/27/nx-s1-5762978/sperm-whale-birth-cooperation-coordination-marine-mammals-science",
        on: "March 27, 2026",
      },
    ],
    picture: {
      shows:
        "Sperm whales seen from below, dark against blue water and a bright, broken surface: a big one with others behind it, and a smaller one swimming underneath",
      credit: "Vitaly Sokol",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:0b4a8510_by_vitaly_sokol-dbw15sol.jpg",
      note: "Other sperm whales, off the Azores. The pictures of the birth are not free to use, but they are in the first study.",
      sky: {
        top: [0.01, 0.035, 0.06],
        low: [0.006, 0.035, 0.075],
      },
      night: 1,
    },
  },
  {
    id: "antimatter",
    name: "Antimatter, in a truck",
    wait: "70 years",
    years: 70.4,
    before:
      "We first made antiprotons in 1955, and could only study them where they were made.",
    line: "In March, 92 antiprotons went for a drive in a truck.",
    when: "March 24, 2026",
    day: "2026-03-24",
    where: "CERN, near Geneva",
    what: [
      "Antimatter is like ordinary matter with its charge reversed. The two destroy each other when they touch, so there is no box to put it in. The 92 antiprotons rode in a machine weighing nearly a ton (850 kg): a vacuum, chilled with liquid helium, where magnetic and electric fields held them clear of the walls.",
      "They did two laps of CERN’s roads in ordinary traffic, nearly five miles (7.5 km) in 24 minutes. Counted afterward, all 92 were there. The idea is to take some to quieter laboratories. The machines that make them disturb the finest measurements, and those might show why the universe is made of matter and hardly any antimatter.",
    ],
    careful:
      "It never left CERN’s grounds. If the trap had failed, the energy let go would have been thousands of times less than one press of a key on a keyboard.",
    then: "First, handing some over to another trap. Then a real journey: eight to ten hours by road, to a laboratory being built in Düsseldorf.",
    some: {
      birds: 2740,
      are: "all of us in 1955",
    },
    sources: [
      {
        title: "Road transport of trapped antiprotons",
        by: "Marcel Leonhardt and others, Nature",
        url: "https://www.nature.com/articles/s41586-026-11019-z",
        on: "September 16, 2026",
        first: true,
      },
      {
        title: "BASE experiment at CERN succeeds in transporting antimatter",
        by: "CERN",
        url: "https://home.cern/base-experiment-cern-succeeds-transporting-antimatter",
        on: "March 24, 2026",
        first: true,
      },
      {
        title: "Antimatter",
        by: "CERN",
        url: "https://home.cern/science/physics/antimatter",
        on: "2026",
        first: true,
      },
      {
        title: "Emilio Segrè, biographical",
        by: "The Nobel Prize",
        url: "https://www.nobelprize.org/prizes/physics/1959/segre/biographical/",
        on: "1959",
      },
    ],
    picture: {
      shows:
        "A white truck with a gray canvas side, seen from the front right corner, cut out on a pale background. A pink box is drawn on its side, where the trap stands",
      credit: "T. Tiemens, BASE; from Marcel Leonhardt’s thesis",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://repository.cern/records/n7139-ahr25",
      note: "The rehearsal, on October 24, 2024, with ordinary protons aboard. The pink box shows where the trap was. This is figure 5.1 of the thesis. Its labels, and a person there for scale, have been taken out, and its white background tinted.",
      sky: {
        top: [0.957, 0.949, 0.918],
        low: [0.957, 0.949, 0.918],
      },
      night: 0,
    },
  },
  {
    id: "silence",
    name: "Nuclear explosions",
    wait: "81 years",
    years: 81.4,
    before:
      "We set off the first nuclear bomb in 1945, and more than 2,000 after it.",
    line: "The last one we know of was nine years ago. We have never gone longer.",
    when: "January 14, 2026, and every day since",
    day: "2026-01-14",
    where: "Everywhere",
    what: [
      "The first was on July 16, 1945, in a desert. Within a month the United States had dropped two more, on Hiroshima and Nagasaki. In the fifty years after that we set one off every nine days, on average, and 178 of them in 1962 alone. Since 1996, when a treaty to ban them was opened for signing, there have been ten.",
      "The tenth was on September 3, 2017. On January 14, 2026, it had been quiet for 3,055 days, one day longer than the old record, from May 1998 to October 2006, and it has stayed quiet since. More than 300 stations listen for the next one day and night, in the ground, in the sea and in the air.",
    ],
    careful:
      "None announced or confirmed, that is: the United States accuses China of a small one in June 2020, China denies it, and the monitors could not tell. Thousands of the bombs still exist, and Washington has talked of testing again.",
    then: "Every day without one is a new record. The treaty to ban them turned 30 in September; nine countries must still ratify it.",
    some: {
      birds: 2385,
      are: "all of us in 1945",
    },
    sources: [
      {
        title: "The Nuclear Testing Moratorium Passes a Milestone",
        by: "Union of Concerned Scientists",
        url: "https://blog.ucs.org/dylan-spaulding/the-nuclear-testing-moratorium-passes-a-milestone/",
        on: "January 14, 2026",
        first: true,
      },
      {
        title: "Statement to the Conference on Disarmament",
        by: "Comprehensive Nuclear-Test-Ban Treaty Organization",
        url: "https://www.ctbto.org/sites/default/files/2026-02/260223%20CD%20Statement.pdf",
        on: "February 23, 2026",
        first: true,
      },
      {
        title: "The Nuclear Testing Tally",
        by: "Arms Control Association",
        url: "https://www.armscontrol.org/factsheets/nuclear-testing-tally",
        on: "October 2025",
      },
      {
        title: "U.S. Accuses China of Nuclear Test, Preparations",
        by: "Arms Control Today",
        url: "https://www.armscontrol.org/act/2026-03/news/us-accuses-china-nuclear-test-preparations",
        on: "March 2026",
      },
    ],
    picture: {
      shows:
        "The whole Earth in sunlight, seen from space: Africa and Arabia near the top, clouds turning over the southern ocean, and Antarctica white at the bottom",
      credit: "NASA EPIC Team",
      licence: "Free to reuse, with credit",
      licenceUrl: "https://epic.gsfc.nasa.gov/about",
      page: "https://epic.gsfc.nasa.gov/?date=2026-01-14",
      note: "Taken on the day itself, at 11:01 UTC on January 14, 2026, from a satellite about 880,000 miles (1.4 million km) away. More black has been added around it.",
      sky: {
        top: [0.012, 0.014, 0.03],
        low: [0.015, 0.017, 0.032],
      },
      night: 1,
    },
  },
  {
    id: "dog",
    name: "How long we’ve had dogs",
    wait: "97 years",
    years: 97.2,
    before:
      "In 1928 a museum was given a jawbone from a cave. Nobody could be sure whose it was.",
    line: "In March its DNA told us: a dog’s. It lived with people 14,300 years ago.",
    when: "March 25, 2026",
    day: "2026-03-25",
    where: "Gough’s Cave, England, and Pınarbaşı, Türkiye",
    what: [
      "The jaw was dug up in the 1920s in Gough’s Cave in Somerset, England, and given to the Natural History Museum in London. It was small for a wolf, and people came to suspect a dog. But the bones of early dogs and of wolves look much the same, and other “first dogs” had turned out to be wolves.",
      "This time they read the whole genome. The same study found an older dog still, at Pınarbaşı in Türkiye, from about 15,800 years ago, long before anybody farmed. Puppies were buried there close to people’s graves, and the dogs were probably fed on fish.",
    ],
    careful:
      "These are the oldest dogs confirmed by their DNA. When and where there was a first dog is not known yet.",
    some: {
      birds: 2033,
      are: "all of us in 1928",
    },
    sources: [
      {
        title:
          "World’s oldest genetic evidence for domestic dogs identified in Europe and Türkiye",
        by: "Natural History Museum, London",
        url: "https://www.nhm.ac.uk/press-office/press-releases/world-s-oldest-genetic-evidence-for-domestic-dogs-identified-in-.html",
        on: "March 25, 2026",
        first: true,
      },
      {
        title:
          "Dogs were widely distributed across western Eurasia during the Palaeolithic",
        by: "Nature",
        url: "https://www.nature.com/articles/s41586-026-10170-x",
        on: "March 25, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "A pale golden retriever with long soft ears and dark eyes, in front of a dark hedge",
      credit: "Johannnes89",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:Golden_Retriever_2020_5.jpg",
      note: "Not the dog from the cave, of course. This is a golden retriever, photographed in December 2020. The picture is cropped, and its foot fades into the dark.",
      sky: {
        top: [0.043, 0.067, 0.055],
        low: [0.043, 0.067, 0.055],
      },
      night: 1,
    },
  },
  {
    id: "melies",
    name: "A lost film of a robot",
    wait: "Over 100 years",
    years: 100,
    before:
      "Around 1897 we filmed a robot, perhaps for the first time, and then lost the film.",
    line: "It was in a trunk in Michigan. Now anybody can watch it.",
    when: "February 26, 2026",
    day: "2026-02-26",
    where: "Library of Congress, Culpeper, Virginia",
    what: [
      "It lasts 45 seconds. Georges Méliès winds up a mechanical clown, which grows until it is as big as he is and starts hitting him with a stick. He gets a very large hammer and knocks it smaller and smaller until it is gone. The word “robot” is more than twenty years younger than the film.",
      "William Frisbee, a potato farmer and schoolteacher in Pennsylvania, went from town to town with a horse, a buggy and a projector. His great-grandson tried for years to find a home for the old reels, and even put them on Facebook Marketplace. Nobody bought them. At the Library of Congress, archivists saw the star on the pedestal: Méliès’s mark.",
    ],
    careful:
      "The robot is a man in a costume, and “probably” the first, as a curator at the Library puts it. This print is a copy, at least three times removed from the original.",
    then: "The other 200 or so. Méliès made more than 500 films, and about 300 are known to exist.",
    some: {
      birds: 1593,
      are: "all of us in 1897",
    },
    sources: [
      {
        title: "Lost 19th century film by Méliès discovered at the Library",
        by: "Library of Congress",
        url: "https://blogs.loc.gov/loc/2026/02/lost-19th-century-film-by-melies-discovered-at-the-library/",
        on: "February 26, 2026",
        first: true,
      },
      {
        title: "Gugusse et l’Automate (the film itself)",
        by: "Library of Congress",
        url: "https://www.loc.gov/item/2026125501/",
        first: true,
      },
      {
        title:
          "Méliès in Michigan: An Interview with Bill McFarland, the Donor Who Saved a Foundational Lost Film",
        by: "Library of Congress",
        url: "https://blogs.loc.gov/now-see-hear/2026/07/melies-in-michigan-an-interview-with-bill-mcfarland-the-donor-who-saved-a-foundational-lost-film/",
        on: "July 2, 2026",
        first: true,
      },
      {
        title:
          "Long-lost Georges Méliès robot film restored by Library of Congress",
        by: "NPR",
        url: "https://www.npr.org/2026/02/28/nx-s1-5730373/georges-melies-robot-film-1897-library-of-congress-gugusse-automate",
        on: "February 28, 2026",
      },
    ],
    picture: {
      shows:
        "A clown in white with a tall hat and a raised stick, standing on a box marked Pierrot Automate, while a man in black crouches and turns a crank",
      credit: "Georges Méliès, Star Film. Library of Congress",
      licence: "Public domain",
      licenceUrl: "https://www.loc.gov/item/2026125501/",
      page: "https://www.loc.gov/item/2026125501/",
      note: "A frame of the film itself, 20 seconds in.",
      sky: {
        top: [0.085, 0.078, 0.06],
        low: [0.045, 0.042, 0.032],
      },
      night: 1,
    },
  },
  {
    id: "sun",
    name: "Sun, wind and water",
    wait: "Over 100 years",
    years: 105,
    before: "Coal made more of our electricity than sun, wind and water.",
    line: "Now they make more electricity than coal does.",
    when: "The twelve months to July 2026",
    where: "The whole world",
    what: [
      "In 2025 renewables made 33.8 percent of the world’s electricity and coal made 33.0 percent. Ember, a think tank that adds up everybody’s figures, says that had not happened for 100 years. Water had edged ahead of coal once before, in 1919, when we used almost 300 times less electricity.",
      "Renewables include burnt wood and waste. Leave those out and coal was still just ahead in 2025. But add up Ember’s monthly figures, and sun, wind and water alone passed coal in the twelve months to July 2026. They have stayed ahead since. Solar makes almost eleven times what it made in 2015.",
    ],
    careful:
      "Coal is still the biggest single source, and electricity is only part of the energy we use. The International Energy Agency puts the crossing in 2026 rather than 2025.",
    some: {
      birds: 1881,
      are: "all of us in 1919",
    },
    sources: [
      {
        title: "Global Electricity Review 2026",
        by: "Ember",
        url: "https://ember-energy.org/latest-insights/global-electricity-review-2026/",
        on: "April 21, 2026",
        first: true,
      },
      {
        title: "Global Electricity Review 2026: 2025 in review",
        by: "Ember",
        url: "https://ember-energy.org/latest-insights/global-electricity-review-2026/2025-in-review/",
        on: "April 21, 2026",
        first: true,
      },
      {
        title: "Monthly Electricity Data",
        by: "Ember",
        url: "https://ember-energy.org/data/monthly-electricity-data/",
        on: "December 21, 2026",
        first: true,
      },
      {
        title:
          "Global power demand to grow 3.6% in 2026 as renewables overtake coal: IEA",
        by: "Down To Earth",
        url: "https://www.downtoearth.org.in/energy/global-power-demand-to-grow-36-in-2026-as-renewables-overtake-coal-iea",
        on: "July 24, 2026",
      },
    ],
    picture: {
      shows:
        "The whole Sun in gold, with bright loops on its face and a glow all around its edge",
      credit: "NASA/SDO and the AIA, EVE and HMI science teams",
      licence: "Public domain",
      licenceUrl: "https://sdo.gsfc.nasa.gov/data/rules.php",
      page: "https://sdo.gsfc.nasa.gov/assets/img/browse/2026/01/01/20260101_115746_4096_0171.jpg",
      note: "The Sun on January 1, 2026, in ultraviolet light, which we can’t see: the gold is added. The caption at the bottom has been taken off.",
      sky: {
        top: [0.006, 0.004, 0.002],
        low: [0.008, 0.005, 0.002],
      },
      night: 1,
    },
  },
  {
    id: "salmon",
    name: "Salmon in the Klamath",
    wait: "Over 100 years",
    years: 107.5,
    before:
      "That’s how long dams kept salmon out of the top of the Klamath River.",
    line: "We took four of the dams down. By March, salmon had hatched there again.",
    when: "March 18, 2026",
    day: "2026-03-18",
    where: "The Sprague and Williamson rivers, Oregon",
    what: [
      "Four power dams, the first of them begun in the 1910s, had shut salmon out of the upper Klamath. After a great many fish died in the river in 2002, the tribes who live along it pressed for years to have the dams taken out. The last came down by October 2024, and within a week Chinook were swimming past.",
      "The next autumn some went on, through the lake at the top and into the rivers that feed it. On March 18, 2026, the Klamath Tribes looked in their traps there and found young salmon that had hatched in the wild. In the first two autumns about 21,000 Chinook swam up past where the lowest dam had been.",
    ],
    careful:
      "It is a beginning. Two dams with fish ladders are still there, some of the fish come from a hatchery, and in this year’s drought a parasite killed hundreds of young ones.",
    then: "The first to hatch above the old dams, in 2025, should be back from the sea in autumn 2027.",
    some: {
      birds: 1867,
      are: "all of us in 1918",
    },
    sources: [
      {
        title:
          "The Klamath Tribes Document First Chinook Salmon Hatch in Upper Klamath Lake Tributaries",
        by: "The Klamath Tribes",
        url: "https://klamathtribes.org/the-klamath-tribes-document-first-chinook-salmon-hatch-in-upper-klamath-lake-tributaries/",
        on: "March 20, 2026",
        first: true,
      },
      {
        title:
          "Rewilding the upper Klamath River Basin: rapid recolonization of Chinook salmon following the world’s largest dam removal",
        by: "Scientific Reports",
        url: "https://www.nature.com/articles/s41598-026-65437-0",
        on: "August 27, 2026",
        first: true,
      },
      {
        title:
          "First salmon since 1912 spotted in Oregon’s Klamath Basin months after dam removal",
        by: "Oregon Department of Fish and Wildlife",
        url: "https://www.dfw.state.or.us/news/2024/10_Oct/101724.asp",
        on: "October 17, 2024",
        first: true,
      },
      {
        title:
          "20,000 Salmon Return to the Klamath—but Challenging Conditions for Recovery Remain",
        by: "Inside Climate News",
        url: "https://insideclimatenews.org/news/27082026/salmon-return-to-klamath-river-after-dam-removals/",
        on: "August 27, 2026",
      },
    ],
    picture: {
      shows:
        "A newly hatched salmon, see-through, with a large dark eye and an orange bag of yolk under its belly",
      credit: "E. Peter Steenstra/USFWS",
      licence: "Public domain",
      licenceUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      page: "https://www.fws.gov/media/atlantic-salmon-sac-fry",
      note: "An Atlantic salmon at the same age, not one of the Chinook from the Klamath. Pale water has been added below it to make the picture tall.",
      sky: {
        top: [0.5, 0.64, 0.74],
        low: [0.9, 0.97, 0.96],
      },
      night: 0,
    },
  },
  {
    id: "runner",
    name: "The two-hour marathon",
    wait: "118 years",
    years: 117.76,
    before: "Nobody had ever run a marathon race in under two hours.",
    line: "In April, two of us did, eleven seconds apart.",
    when: "April 26, 2026",
    day: "2026-04-26",
    where: "London, England",
    what: [
      "The list of marathon records begins in London, at the Olympics of 1908. The first man over the line had collapsed and been helped, so he was disqualified; the second took 2 hours 55 minutes. On April 26, in London again, Sabastian Sawe of Kenya ran the same 26 miles and 385 yards in 1:59:30.",
      "Eleven seconds behind him came Yomif Kejelcha of Ethiopia, in his first marathon. “I ran a relaxed and controlled race until 41K and then my legs were done,” he said. That left three quarters of a mile. Jacob Kiplimo of Uganda, who was third, was inside the old record of 2:00:35 as well. The same day Tigst Assefa of Ethiopia set the record for a race of women only, 2:15:41.",
    ],
    careful:
      "Eliud Kipchoge ran the distance in 1:59:40 in 2019, with a team of pacemakers in an event set up for him, so it did not count. Wheelchair racers have been finishing marathons in under two hours since 1980.",
    some: {
      birds: 1739,
      are: "all of us in 1908",
    },
    sources: [
      {
        title: "Ratified: world records for Sawe, Ehammer, Charlton and more",
        by: "World Athletics",
        url: "https://www.worldathletics.org/en/news/ratified-world-records-sawe-ehammer-charlton-mcrae-yan-duplantis-assefa",
        on: "July 22, 2026",
        first: true,
      },
      {
        title:
          "Sawe smashes two-hour barrier to make sporting history at the 2026 TCS London Marathon",
        by: "London Marathon Events",
        url: "https://www.londonmarathonevents.co.uk/london-marathon/article/sawe-smashes-two-hour-barrier-make-sporting-history-2026-tcs-london",
        on: "April 2026",
        first: true,
      },
      {
        title: "Champions of the Boston Marathon",
        by: "Boston Athletic Association",
        url: "https://www.baa.org/races/boston-marathon/results/champions",
        on: "read December 30, 2026",
        first: true,
      },
      {
        title:
          "Race against time: How the marathon world record has changed down the years",
        by: "Press Association, at Yahoo Sports",
        url: "https://uk.sports.yahoo.com/news/race-against-time-marathon-world-120716934.html",
        on: "October 14, 2019",
      },
    ],
    picture: {
      shows:
        "Sabastian Sawe in mid-stride in a red vest with his name on it, a cyclist on one side of him and two other runners close by",
      credit: "Leonhard Lenz",
      licence: "CC0 1.0",
      licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
      page: "https://commons.wikimedia.org/wiki/File:Sabastian_Sawe_at_Berlin-Marathon_2025-09-21_01.jpg",
      note: "This is Berlin in September 2025, seven months before the race in London.",
      sky: {
        top: [0.79, 0.805, 0.835],
        low: [0.645, 0.65, 0.675],
      },
      night: 0,
    },
  },
  {
    id: "sleep",
    name: "Sleeping sickness",
    wait: "About 120 years",
    years: 120,
    before:
      "The first drug for sleeping sickness was arsenic. Tried on East Africans, it blinded some.",
    line: "This year a new drug was approved: three pills, taken once.",
    when: "June 2026",
    where: "Democratic Republic of the Congo",
    what: [
      "Sleeping sickness comes from the bite of a tsetse fly. It starts as a fever, gets into the brain, breaks up sleep, and nearly always kills if it is not treated. From the 1940s until this century the drug for the late stage was made from arsenic as well, and it killed about one patient in 20.",
      "In June the Democratic Republic of the Congo, which has more than half of all cases, approved acoziborole: three pills, swallowed once. In the main trial it worked for 159 of 167 people whose illness had reached the brain, and for all 41 caught earlier. There is no need for a needle in the spine first, to see how far it has gone.",
    ],
    careful:
      "This is the latest of several steps: arsenic began to give way to something safer in 2009, and since 2018 there has been a ten-day course of pills. The new pills are for the most common form, from the age of 12, and are not in use yet.",
    then: "They should reach patients early in 2027, free. In 1998 there were nearly 40,000 known cases; now there are a few hundred a year.",
    some: {
      birds: 1695,
      are: "all of us in 1905",
    },
    sources: [
      {
        title:
          "DRC approves the use of acoziborole, a breakthrough one-day oral treatment against sleeping sickness",
        by: "Drugs for Neglected Diseases initiative",
        url: "https://dndi.org/press-releases/2026/drc-approves-use-acoziborole-breakthrough-one-day-oral-treatment-against-sleeping-sickness/",
        on: "June 12, 2026",
        first: true,
      },
      {
        title:
          "Acoziborole Winthrop: opinion on medicine for use outside the EU",
        by: "European Medicines Agency",
        url: "https://www.ema.europa.eu/en/opinion-medicine-use-outside-EU/human/acoziborole-winthrop",
        on: "February 27, 2026",
        first: true,
      },
      {
        title:
          "Acoziborole partnership receives 2026 Innovating for Impact Award",
        by: "Drugs for Neglected Diseases initiative",
        url: "https://dndi.org/press-releases/2026/clone-this-for-pr-without-translations-2/",
        on: "December 10, 2026",
        first: true,
      },
      {
        title:
          "The development of drugs for treatment of sleeping sickness: a historical review",
        by: "Dietmar Steverding, Parasites & Vectors",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC2848007/",
        on: "2010",
      },
    ],
    picture: {
      shows:
        "A tsetse fly from the side, just after a meal: its belly is round and red with blood behind a net of white threads",
      credit: "Geoffrey Attardo, published by Oregon State University",
      licence: "CC BY-SA 2.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
      page: "https://www.flickr.com/photos/oregonstateuniversity/10040375154/",
      note: "The red is blood it has just drunk. More of the plain background has been added above and below it.",
      sky: {
        top: [0.8, 0.8, 0.81],
        low: [0.94, 0.945, 0.95],
      },
      night: 0,
    },
  },
  {
    id: "dakar",
    name: "The Olympics, in Africa",
    wait: "130 years",
    years: 130.6,
    before:
      "The modern Olympics began in 1896 and had never been held in Africa.",
    line: "In October, the Youth Olympics opened in Dakar.",
    when: "October 31, 2026",
    day: "2026-10-31",
    where: "Dakar, Senegal",
    what: [
      "The first modern Games were in Athens, in April 1896. It took the Olympics 130 years to come to Africa. For two weeks some 2,700 athletes from all over the world, 14 to 17 years old, met in Senegal for 25 sports, from track and field to beach wrestling. They should have come in 2022, but the pandemic got in the way.",
      "Kirsty Coventry, who heads the Olympic committee, is from Zimbabwe and used to swim for it. On the first night she said she was “so proud that our continent is welcoming the Olympic Movement for the very first time.” Three days later Kenya won the women’s rugby sevens, which no African team had done at a Youth Olympics.",
    ],
    careful:
      "These were the Youth Olympics, for athletes of 17 and under. The full Games have still never been held in Africa.",
    then: "South Africa is officially in the running to hold the full Games in 2036.",
    some: {
      birds: 1583,
      are: "all of us in 1896",
    },
    sources: [
      {
        title:
          "Senegal prepares to welcome young athletes from around the world for Africa’s first Olympic sporting event",
        by: "International Olympic Committee",
        url: "https://newsroom.olympics.com/record/3670",
        on: "July 23, 2026",
        first: true,
      },
      {
        title: "Senegal kicks off Youth Games, Africa’s first-ever Olympics",
        by: "AFP, at Eyewitness News",
        url: "https://www.ewn.co.za/2026/11/01/senegal-kicks-off-youth-games-africas-first-ever-olympics",
        on: "November 1, 2026",
      },
      {
        title:
          "Dakar 2026 closes, bringing historic first Olympic event in Africa to a finish",
        by: "Xinhua, at People’s Daily Online",
        url: "https://en.people.cn/n3/2026/1114/c90000-20519007.html",
        on: "November 14, 2026",
      },
      {
        title: "Athens 1896",
        by: "Canadian Olympic Committee",
        url: "https://olympic.ca/games/1896-athens/",
        on: "read December 30, 2026",
      },
    ],
    picture: {
      shows:
        "The whole Earth from space with Africa in the middle, sand above and green below, under white cloud",
      credit: "NASA EPIC Team",
      licence: "Free to reuse, with credit",
      licenceUrl: "https://epic.gsfc.nasa.gov/about",
      page: "https://epic.gsfc.nasa.gov/?date=2026-10-31",
      note: "Not the Games but the place: Africa on the morning they opened, at 09:41 in Dakar, from a spacecraft 930,000 miles away. Dakar is at the far left, on the western tip.",
      sky: {
        top: [0.006, 0.008, 0.016],
        low: [0.01, 0.012, 0.022],
      },
      night: 1,
    },
  },
  {
    id: "ancestors",
    name: "Six people, home from Paris",
    wait: "134 years",
    years: 134.5,
    before:
      "Thirty-three people were taken to Paris in 1892 and put on show. Eight died there.",
    line: "On December 5 their people laid six of them to rest at home.",
    when: "December 5, 2026",
    day: "2026-12-05",
    where: "Iracoubo, French Guiana",
    what: [
      "They were Kali’na and Arawak, from the mouth of the Maroni river. Crowds paid to look at them in the Jardin d’Acclimatation, a Paris park that is still open, in winter, barefoot. Couani, Emo-Marita, Ibipio, Mayaré, Miacapo and Pékapé died within weeks of each other. None was older than 25. A museum gave their bones numbers and kept them in boxes.",
      "Corinne Toka-Devilliers is descended from one who lived. She asked for the dead back, and in June parliament passed a special law to allow it, without a vote against. At the tomb Jean-Paul Fereira, the territory’s president, spoke of sadness, “because we should never have had to share this moment,” and of joy at seeing their ancestors on their land again.",
    ],
    careful:
      "“This is above all a day of mourning,” said the territory’s president. The bodies of the other two, Malé and Gaseï, have not been found, and the museum still has over 23,000 human remains.",
    some: {
      birds: 1542,
      are: "all of us in 1892",
    },
    sources: [
      {
        title: "The return of the Kali’na and Arawak dead (in French)",
        by: "Ministry of Culture, France",
        url: "https://www.culture.gouv.fr/presse/communiques-de-presse/catherine-pegard-ministre-de-la-culture-naima-moutchou-ministre-des-outre-mer-se-felicitent-a-la-suite-de-la-ceremonie-de-restitution-des-reste",
        on: "December 3, 2026",
        first: true,
      },
      {
        title:
          "Speech at the return of the Kali’na and Arawak dead (in French)",
        by: "President of France",
        url: "https://www.elysee.fr/front/pdf/elysee-module-27825-fr.pdf",
        on: "December 3, 2026",
        first: true,
      },
      {
        title: "Live from Iracoubo, on the day of the burial (in French)",
        by: "France-Guyane",
        url: "https://www.franceguyane.fr/actualite/societe-social-emploi/direct-a-iracoubo-laboutissement-dun-long-processus-de-restitution-historique-1102020.php",
        on: "December 5, 2026",
      },
      {
        title:
          "After 134 years, 6 Indigenous people from South America who died in Paris’ ‘human zoo’ head home",
        by: "Associated Press, at KSL",
        url: "https://www.ksl.com/article/51649740/after-134-years-6-indigenous-people-from-south-america-who-died-in-paris-human-zoo-head-home",
        on: "December 3, 2026",
      },
      {
        title:
          "Report on the return of human remains in public collections (in French)",
        by: "French Senate",
        url: "https://www.senat.fr/rap/l22-715/l22-715_mono.html",
        on: "June 8, 2023",
        first: true,
      },
    ],
    picture: {
      shows:
        "The mouth of the Maroni river from space, a pale river running through dark forest to the sea",
      credit: "Contains modified Copernicus Sentinel data 2026",
      licence: "Free to use with credit",
      licenceUrl:
        "https://sentinels.copernicus.eu/documents/247904/690755/Sentinel_Data_Legal_Notice",
      page: "https://earth-search.aws.element84.com/v1/collections/sentinel-2-l2a/items/S2A_21NZG_20260902_0_L2A",
      note: "This is where they came from, photographed on September 2, 2026. There is no picture of them here, because they never chose to be looked at.",
      sky: {
        top: [0.05, 0.115, 0.07],
        low: [0.045, 0.105, 0.062],
      },
      night: 1,
    },
  },
  {
    id: "church",
    name: "The Sagrada Família",
    wait: "144 years",
    years: 143.93,
    before: "Nobody who started this church lived to see the top of it.",
    line: "In February the Sagrada Família reached its full height.",
    when: "February 20, 2026",
    day: "2026-02-20",
    where: "Barcelona, Spain",
    what: [
      "The first stone was laid on March 19, 1882. Antoni Gaudí took over the next year and worked on it until he died, in 1926; he lived to see one bell tower finished. In 1936, in the civil war, his plans were burned and his models smashed, and the work went on from what could be saved.",
      "On February 20 the last piece of a white cross was set on the tallest tower, 566 feet (172.5 meters) up. No church in the world is taller. Pope Leo XIV blessed the tower on June 10, a hundred years to the day after Gaudí died.",
    ],
    careful:
      "It is not finished. The main entrance is still to come, there are homes where the steps up to it would go, and an agreement signed on December 17 says the people who live in them have to be rehoused.",
    then: "Work goes on inside the tower in 2027 and 2028.",
    some: {
      birds: 1434,
      are: "all of us in 1882",
    },
    sources: [
      {
        title: "Cross lands in sky above Barcelona",
        by: "Sagrada Família",
        url: "https://sagradafamilia.org/en/-/una-creu-que-arriba-al-cel-de-barcelona",
        on: "February 20, 2026",
        first: true,
      },
      {
        title: "History of the Temple",
        by: "Sagrada Família",
        url: "https://sagradafamilia.org/en/history-of-the-temple",
        on: "read December 30, 2026",
        first: true,
      },
      {
        title:
          "Pope Leo XIV presides over solemn mass commemorating hundredth anniversary of Antoni Gaudí’s death and blesses tower of Jesus Christ",
        by: "Sagrada Família",
        url: "https://sagradafamilia.org/en/-/el-papa-lleo-xiv-presideix-la-missa-solemne-de-commemoracio-del-centenari-de-la-mort-d-antoni-gaudi-i-beneeix-la-torre-de-jesucrist",
        on: "June 10, 2026",
        first: true,
      },
      {
        title:
          "Government, City Council, Archbishopric and Sagrada Família forge alliance to complete the Temple",
        by: "Sagrada Família",
        url: "https://sagradafamilia.org/en/-/generalitat-ajuntament-arquebisbat-i-sagrada-familia-segellen-l-alianca-per-a-la-culminacio-del-temple",
        on: "December 23, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "The stone towers of the Sagrada Família against a blue sky, a white cross on the tallest, and a crane beside them",
      credit: "ProtoplasmaKid",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:Fachada_de_la_Sagrada_Familia_-_2026_-_a.jpg",
      note: "Taken on November 8, 2026.",
      sky: {
        top: [0.085, 0.3, 0.68],
        low: [0.15, 0.42, 0.785],
      },
      night: 1,
    },
  },
  {
    id: "riemann",
    name: "The Riemann hypothesis",
    wait: "167 years",
    years: 167.0,
    before:
      "In 1859 Bernhard Riemann made a guess about prime numbers. Nobody could prove it.",
    line: "In November a proof came, and it has passed every check so far.",
    when: "November 20, 2026",
    day: "2026-11-20",
    what: [
      "Riemann guessed how the prime numbers are spread out among all the others. He wished for a proof, but had put the search aside “after some fleeting futile attempts.” On November 20 Levent Alpöge, a mathematician at Anthropic, released one that he had found working with Claude, the company’s AI.",
      "It is written for a computer to check: 17 million lines at first, and 113,000 within a week. The people who look after that checking language, Lean, certified the first version the next day, and dozens of others ran it too. Andrew Sutherland at MIT and Michael Rubinstein at Waterloo used independently written checking programs and found no errors. Both had Claude run the checks for them.",
    ],
    careful:
      "No journal has refereed it yet, and the Clay Institute, which offers a million dollars for a proof, says the road to human understanding “will undoubtedly be arduous.” A rival, OpenAI, has since published a very different proof, which passes the same checks, and one of another of the Institute’s problems, by Birch and Swinnerton-Dyer. This page was made by Claude, and its owner works at Anthropic, whose mathematician and model made the first.",
    then: "Understanding why it is true. One version written out for people to read runs to 698 pages.",
    some: {
      birds: 1295,
      are: "all of us in 1859",
    },
    sources: [
      {
        title: "Lean verification of the Riemann Hypothesis",
        by: "Lean FRO and the Mathlib Initiative",
        url: "https://leanprover-community.github.io/blog/posts/riemann-hypothesis/",
        on: "November 21, 2026",
        first: true,
      },
      {
        title:
          "Verification files for the Lean proof of the Riemann Hypothesis",
        by: "Andrew V. Sutherland, MIT",
        url: "https://math.mit.edu/~drew/grh/",
        on: "November 27, 2026",
        first: true,
      },
      {
        title: "An independent check of the Lean proof of RH and GRH",
        by: "Michael Rubinstein, University of Waterloo",
        url: "https://mrubinst.github.io/grh-lean-verification/",
        on: "November 21, 2026",
        first: true,
      },
      {
        title: "Millennium Prize Problems Update",
        by: "Clay Mathematics Institute",
        url: "https://www.claymath.org/news/millennium-prize-problems-update-2/",
        on: "December 23, 2026",
        first: true,
      },
      {
        title:
          "Verification files for a Lean proof of the Riemann Hypothesis for Dedekind zeta functions (OpenAI’s)",
        by: "Andrew V. Sutherland, MIT",
        url: "https://math.mit.edu/~drew/erh/",
        on: "December 24, 2026",
        first: true,
      },
      {
        title:
          "On a complete written proof of the Generalized Riemann Hypothesis for Dirichlet L-Functions",
        by: "Baiying Liu, on arXiv",
        url: "https://arxiv.org/abs/2611.38136",
        on: "November 27, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "An engraved portrait of a man with a full dark beard, small wire glasses and a bow tie, looking straight at us",
      credit: "Smithsonian Libraries, Dibner Library",
      licence: "No known copyright restrictions",
      licenceUrl: "https://www.flickr.com/commons/usage/",
      page: "https://www.flickr.com/photos/smithsonian/2551069295/",
      note: "Bernhard Riemann in 1863, four years after he made the guess.",
      sky: {
        top: [0.93, 0.925, 0.91],
        low: [0.945, 0.94, 0.925],
      },
      night: 0,
    },
  },
  {
    id: "tortoises",
    name: "The tortoises of Floreana",
    wait: "Over 180 years",
    years: 188,
    before:
      "We ate the giant tortoises of Floreana until there were none left.",
    line: "In February, 158 of their descendants came home.",
    when: "February 20, 2026",
    day: "2026-02-20",
    where: "Floreana, Galápagos, Ecuador",
    what: [
      "Whaling ships stopped at Floreana for fresh meat and carried off thousands. Settlers came in 1832, with dogs and pigs. By 79 ships’ logbooks, the last from Floreana were taken in 1837. But sailors had also put some down on Isabela, another of the islands, and in 2000 people there noticed a few with the wrong shape of shell.",
      "Tests showed that they were partly from Floreana. The closest were brought together to breed, and in February 158 of their young were let go on the island, each with a small GPS tag. They are 12 to 14 years old. By eating, walking about and dropping seeds, they should slowly turn it back into what it was.",
    ],
    careful:
      "They are hybrids, and no pure Floreana tortoise is known to be alive. There is no record of when the last one died, so “more than 180 years” is the project’s own count.",
    then: "More will be let go every year. These will not have young of their own for 15 to 20 years.",
    some: {
      birds: 1203,
      are: "all of us in 1837",
    },
    sources: [
      {
        title:
          "158 Endangered Tortoises Released onto Floreana Island, Galápagos for First Time in over 180 Years",
        by: "Charles Darwin Foundation",
        url: "https://www.darwinfoundation.org/en/news/newsroom/158-endangered-tortoises-released-onto-floreana-island-galapagos-for-first-time-in-over-180-years/",
        on: "February 20, 2026",
        first: true,
      },
      {
        title: "A Homecoming for Floreana",
        by: "Galápagos Conservancy",
        url: "https://www.galapagos.org/newsroom/a-homecoming-for-floreana/",
        on: "February 25, 2026",
        first: true,
      },
      {
        title: "Floreana Giant Tortoise Returns Home (fact sheet)",
        by: "Galápagos Conservancy",
        url: "https://www.galapagos.org/wp-content/uploads/2026/02/Floreana-Giant-Tortoise-Release.pdf",
        on: "February 2026",
        first: true,
      },
      {
        title:
          "On the extinct Galápagos tortoise that inhabited Charles Island",
        by: "R. Broom, Zoologica",
        url: "https://archive.org/download/biostor-194487/biostor-194487.pdf",
        on: "1929",
      },
    ],
    picture: {
      shows:
        "A giant tortoise coming toward us, its neck up out of its shell and its big front feet apart",
      credit: "Bex-Lemon",
      licence: "CC BY-SA 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:Galapagos_Giant_Tortoise;_Galapagos-Riesenschildkr%C3%B6te_bzw._San-Crist%C3%B3bal-Riesenschildkr%C3%B6te_(2023).jpg",
      note: "Not one of the 158. This one lives on San Cristóbal, another of the islands, and was photographed in 2023.",
      sky: {
        top: [0.075, 0.078, 0.068],
        low: [0.07, 0.062, 0.052],
      },
      night: 1,
    },
  },
  {
    id: "horses",
    name: "Przewalski’s horses",
    wait: "About 200 years",
    years: 200,
    before: "There were no Przewalski’s horses left on the Kazakh steppe.",
    line: "In August, two foals were born there.",
    when: "August 22 and 30, 2026",
    day: "2026-08-30",
    where: "The Altyn Dala steppe, Kazakhstan",
    what: [
      "Early on August 22 a mare called Tessa had a foal on a reserve in central Kazakhstan. Eight days later a mare called Umbra had one too. Both are male, and they have been named Botai and Tumar. The people who look after them think Tessa’s may be the first Przewalski’s horse born on that steppe in two centuries.",
      "The last wild one was seen in the Gobi in 1969. All those alive come from 12 caught before 1948 and bred in zoos. Since 2024, 22 have been flown in, and taught to find food under snow. “When you see a horse on the steppe,” says Albert Salemgareyev, who runs this, “it looks like it belongs on the steppe.”",
    ],
    careful:
      "“May be the first” is the project’s own judgment, and only for this steppe: ten horses taken to the southeast of the country from 2003 had foals, but only five were left by 2023. The foals were born inside a big fence, and others already live free in Mongolia and China.",
    then: "If the foals get through the winter, which is not certain, they and their families will be let out onto the open steppe in May.",
    some: {
      birds: 1133,
      are: "all of us in about 1826",
    },
    sources: [
      {
        title:
          "After 200 years, a birth of the world’s last truly wild horse on Kazakhstan’s steppe",
        by: "UN Environment Programme",
        url: "https://www.unep.org/en/news-and-stories/story/after-200-years-birth-worlds-last-truly-wild-horse-kazakhstans-steppe",
        on: "September 23, 2026",
        first: true,
      },
      {
        title:
          "Rewilding an ecosystem: new generation of Przewalski’s horses released into the Kazakh steppe",
        by: "Leibniz Institute for Zoo and Wildlife Research",
        url: "https://www.izw-berlin.de/en/press-release/rewilding-an-ecosystem-new-generation-of-przewalski-s-horses-released-into-the-kazakh-steppe.html",
        on: "June 8, 2026",
        first: true,
      },
      {
        title:
          "First Przewalski’s Horse Foals Born in Kazakhstan Named Botai and Tumar",
        by: "The Astana Times",
        url: "https://astanatimes.com/2026/10/first-przewalskis-horse-foals-born-in-kazakhstan-named-botai-and-tumar/",
        on: "October 4, 2026",
      },
      {
        title: "The incredible comeback of the world’s last wild horses",
        by: "National Geographic",
        url: "https://www.nationalgeographic.com/animals/article/ami-vitale-photos-przewalski-horses-rewilding-kazakhstan",
        on: "December 5, 2025",
      },
      {
        title:
          "Kazakhstan’s Returning Wild Horses Face First Winter as Specialists Track Their Adaptation",
        by: "The Astana Times",
        url: "https://astanatimes.com/2026/12/kazakhstans-returning-wild-horses-face-first-winter-as-specialists-track-their-adaptation/",
        on: "December 5, 2026",
      },
      {
        title:
          "Wild horses return to their historic natural habitat in Kazakhstan",
        by: "Global Voices",
        url: "https://globalvoices.org/2024/06/14/wild-horses-return-to-their-historic-natural-habitat-in-kazakhstan/",
        on: "June 14, 2024",
      },
    ],
    picture: {
      shows:
        "A pale foal, one week old, running over green grass with its tail up",
      credit: "Michael Gäbler",
      licence: "CC BY 3.0",
      licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
      page: "https://commons.wikimedia.org/wiki/File:Przewalski%27s_colt_running.jpg",
      note: "Not one of the two. This Przewalski’s foal was a week old, in a German game park in 2010, and running to his mother. The grass at the bottom has been darkened.",
      sky: {
        top: [0.309, 0.346, 0.107],
        low: [0.276, 0.326, 0.088],
      },
      night: 1,
    },
  },
  {
    id: "mozart",
    name: "Mozart’s handwriting",
    wait: "230 years",
    years: 230,
    before:
      "In 1795 a music lesson book went into a Paris library. The teacher was not named.",
    line: "In February a librarian recognized Mozart’s handwriting.",
    when: "February 2, 2026",
    day: "2026-02-02",
    where: "National Library of France, Paris",
    what: [
      "François-Pierre Goy looks after the library’s music from before 1800. He was going through a pile of anonymous manuscripts that he wanted to finish before he retired, and in one notebook the treble clefs were round and leaned a little forward. “Could it be him?” he thought. In April an expert from Salzburg said that it was.",
      "It holds the lessons Mozart, aged 22, gave Marie-Louise-Philippine de Guînes, a duke’s daughter and a fine harpist, in 1778. He complained to his father that she had no ideas. All the same, the two hands take turns through most of its 44 pages, and between them they finished six pieces for flute and harp. On June 21 they were played in public for the first time.",
    ],
    careful:
      "The book is not signed: the case rests on the handwriting, the French paper, and stamps that match another Mozart score from the same house. Part of the music is his pupil’s.",
    some: {
      birds: 963,
      are: "all of us in 1795",
    },
    sources: [
      {
        title:
          "Discovery of an unpublished autograph manuscript by Mozart in the BnF Music Department",
        by: "National Library of France",
        url: "https://www.bnf.fr/en/actualitesEN/discovery-unpublished-autograph-manuscript-mozart-bnf-music-department",
        on: "June 19, 2026",
        first: true,
      },
      {
        title: "French curator unearths rare Mozart manuscript",
        by: "AFP, in The Manila Times",
        url: "https://www.manilatimes.net/2026/06/19/world/french-curator-unearths-rare-mozart-manuscript/2369005",
        on: "June 19, 2026",
      },
      {
        title:
          "Newly uncovered Mozart manuscript gets world premiere in France",
        by: "Euronews",
        url: "https://www.euronews.com/culture/2026/06/23/newly-uncovered-mozart-manuscript-gets-world-premiere-in-france",
        on: "June 23, 2026",
      },
    ],
    picture: {
      shows: "Mozart in a red coat and a powdered wig, turning to look at us",
      credit: "Barbara Krafft, 1819. Gesellschaft der Musikfreunde, Vienna",
      licence: "Public domain",
      licenceUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      page: "https://commons.wikimedia.org/wiki/File:Barbara_Krafft_-_Portr%C3%A4t_Wolfgang_Amadeus_Mozart_(1819).jpg",
      note: "The pictures of the notebook are not free to use, so this is the teacher, as Barbara Krafft painted him in 1819, long after he had died.",
      sky: {
        top: [0.16, 0.125, 0.085],
        low: [0.075, 0.055, 0.04],
      },
      night: 1,
    },
  },
  {
    id: "maya",
    name: "A Maya mathematician",
    wait: "Over 1,200 years",
    years: 1244,
    before: "Someone wrote a sum on a wall in Guatemala and put a name to it.",
    line: "In July we read the name: White-chested Fox.",
    when: "July 14, 2026",
    day: "2026-07-14",
    where: "Xultun, Guatemala",
    what: [
      "The wall is in a small room where scribes seem to have made books. The sum is eleven signs in black paint, 7½ inches (19 cm) tall. It counts 2,920 days, which is eight years for us and five rounds for Venus, and brings the two back to where they started. Its first date is in November 781.",
      "The last two signs read “so says” and then a name, Sak Tahn Waax: White-chested Fox. The room was found in 2010. Some of the paint is gone, and photographs taken in one color of light after another helped with the rest. No other ancient Maya mathematician is known by name.",
    ],
    careful:
      "Part of the text is reconstructed. Fox may have worked it out, or may be somebody the writer was quoting.",
    some: {
      birds: 284,
      are: "all of us in 781",
    },
    sources: [
      {
        title:
          "Identification and work of an eighth-century Maya mathematician",
        by: "Antiquity",
        url: "https://www.cambridge.org/core/journals/antiquity/article/identification-and-work-of-an-eighthcentury-maya-mathematician/FDE9610F9D80ADBC245CAC2B8F204070",
        on: "July 14, 2026",
        first: true,
      },
      {
        title:
          "Archaeologists decipher the name of a Maya astronomer for the first time",
        by: "National Geographic",
        url: "https://www.nationalgeographic.com/history/article/first-maya-astronomer-mathematician-name",
        on: "July 13, 2026",
      },
      {
        title:
          "Name of ancient Maya astronomer-mathematician deciphered for the first time",
        by: "The Art Newspaper",
        url: "https://www.theartnewspaper.com/2026/07/13/name-of-ancient-maya-astronomer-mathematician-deciphered-for-the-first-time",
        on: "July 14, 2026",
      },
    ],
    picture: {
      shows:
        "Two Maya numbers side by side on an old page: black dots and bars, and a red shell under each for zero",
      credit:
        "Saxon State and University Library Dresden, World Digital Library",
      licence: "No known copyright restrictions",
      licenceUrl: "https://www.loc.gov/item/2021667917/",
      page: "https://www.loc.gov/item/2021667917/",
      note: "This is not the wall. It is a later Maya book, the Dresden Codex, with the same number in it. On the right: eight 360s, two 20s and a shell for zero make 2,920. On the left is twice that.",
      sky: {
        top: [0.875, 0.825, 0.77],
        low: [0.825, 0.765, 0.705],
      },
      night: 0,
    },
  },
  {
    id: "scroll",
    name: "A book burned by Vesuvius",
    wait: "1,947 years",
    years: 1946.7,
    before: "Vesuvius burned a book shut.",
    line: "In June we read what’s left of it, without opening it.",
    when: "June 25, 2026",
    day: "2026-06-25",
    where: "Naples, where it is kept, and Grenoble, where it was X-rayed",
    what: [
      "When Vesuvius erupted in AD 79 (the month is argued about) it turned a library in Herculaneum to charcoal. People tried to open this roll by hand in the 19th century, in 1969 and in the 1980s. They destroyed the outer layers, and left a core about three inches (8 cm) tall.",
      "This time nobody opened it. X-rays found every turn of the papyrus, software laid them flat, and nine specialists read what survives of the Greek, end to end. It is about how people become better, probably by a Stoic. We won’t grasp a thing, one line says, “if in some way we depart from ourselves and from our own nature.”",
    ],
    careful:
      "Only the core is left: the lower part of about 22 columns, with gaps. The paper is still a preprint, and it calls its transcription preliminary.",
    then: "Since October, letters have been found inside nine more closed rolls. Hundreds are still waiting.",
    some: {
      birds: 236,
      are: "all of us in AD 79",
    },
    sources: [
      {
        title: "An entire Herculaneum scroll has been read for the first time",
        by: "Vesuvius Challenge",
        url: "https://scrollprize.org/firstscroll",
        on: "June 25, 2026",
        first: true,
      },
      {
        title:
          "Complete virtual unwrapping and reading of a rolled Herculaneum papyrus",
        by: "Giorgio Angelotti and others, arXiv",
        url: "https://arxiv.org/abs/2606.29085",
        on: "June 27, 2026, revised November 23, 2026",
        first: true,
      },
      {
        title: "Prize Winners",
        by: "Vesuvius Challenge",
        url: "https://scrollprize.org/winners",
        on: "December 2026",
        first: true,
      },
      {
        title:
          "La data della distruzione di Pompei: premesse per un dibattito aperto",
        by: "Archaeological Park of Pompeii",
        url: "https://pompeiisites.org/wp-content/uploads/27_E-Journal_La-data-della-distruzione-di-Pompei_2.pdf",
        on: "December 12, 2024",
      },
    ],
    picture: {
      shows:
        "A burnt papyrus roll, black, creased and crushed, like a lump of charcoal",
      credit: "I. Bukreeva and others, Scientific Reports, 2016",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://www.nature.com/articles/srep27227",
      note: "This is another roll from the same library, PHerc. 375, which is also in Naples. The picture is cropped, and its pale background has been carried further out on every side.",
      sky: {
        top: [0.749, 0.839, 0.894],
        low: [0.749, 0.839, 0.894],
      },
      night: 0,
    },
  },
  {
    id: "worm",
    name: "Guinea worm",
    wait: "Over 2,000 years",
    years: 2100,
    before:
      "That’s how long Guinea worm has been getting into us through our drinking water.",
    line: "In 1986, 3.5 million of us. This year, eight so far.",
    when: "January to November 2026",
    where: "Chad, Angola, Ethiopia and Mali",
    what: [
      "You swallow the larvae in a drink from a pond. About a year later a worm two or three feet long comes out through a blister, usually on the lower leg, and it can lay you up for weeks. One was found in an Egyptian mummy, and a Greek writer probably describes them in the second century BC.",
      "There is no vaccine for it and no cure. What has nearly finished it is clean wells, cloth and pipe filters, and hundreds of thousands of volunteers who teach their own neighbors how it spreads. The Carter Center has led that work since 1986, when there were 3.5 million cases a year.",
    ],
    careful:
      "That is up to the end of November, and provisional. It isn’t gone: 601 animals, most of them dogs, had it in the same months, and some villages in Mali are too dangerous to check.",
    then: "There were ten cases in all of 2025, the lowest count there had been. The full count for 2026 should come early next year.",
    some: {
      birds: 214,
      are: "all of us in 150 BC",
    },
    sources: [
      {
        title: "Guinea Worm Wrap-Up #337",
        by: "The Carter Center",
        url: "https://www.cartercenter.org/publication/guinea-worm-wrap-up-337/",
        on: "December 11, 2026",
        first: true,
      },
      {
        title:
          "Guinea Worm Disease Reaches All-Time Low: Only 10 Human Cases Reported in 2025",
        by: "The Carter Center",
        url: "https://www.cartercenter.org/news/guinea-worm-announcement/",
        on: "January 30, 2026",
        first: true,
      },
      {
        title: "Dracunculiasis (Guinea-worm disease)",
        by: "World Health Organization",
        url: "https://www.who.int/news-room/fact-sheets/detail/dracunculiasis-(guinea-worm-disease)",
      },
      {
        title: "Jimmy Carter and Eradication of Guinea Worm Disease",
        by: "Emerging Infectious Diseases",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC13322417/",
        on: "July 2026",
      },
    ],
    picture: {
      shows:
        "Two hands holding up a metal strainer with a white cloth tied under it, in a river. Water is being poured in from a bucket, and runs out through the cloth.",
      credit: "CDC Public Health Image Library",
      licence: "Public domain",
      page: "https://phil.cdc.gov/Details.aspx?pid=8206",
      note: "Taken in 1990. The worm’s larvae live in water fleas, which are just big enough for a cloth like this one to catch. Cropped to the hands.",
      sky: {
        top: [0.12, 0.155, 0.19],
        low: [0.19, 0.235, 0.275],
      },
      night: 1,
    },
  },
  {
    id: "trachoma",
    name: "Trachoma",
    wait: "Over 3,000 years",
    years: 3500,
    before: "Trachoma has been blinding us since the time of the pharaohs.",
    line: "This year eight more countries were declared safe from it.",
    when: "February 18 to December 2, 2026",
    day: "2026-12-02",
    where:
      "Libya, Algeria, Australia, Tunisia, El Salvador, Timor-Leste, Eritrea and Namibia",
    what: [
      "Trachoma is an eye infection that spreads by hands, cloths and flies. Caught again and again, it scars the inside of the eyelid until the lashes turn in and scratch the eye blind. It is described in an Egyptian papyrus from about 1500 BC, and no other infection blinds more of us.",
      "What works is an operation for the lashes, antibiotics given away district by district, clean faces and clean water. Within living memory at least half of Tunisia had trachoma. In Australia it hung on in remote Aboriginal communities long after it had gone from everywhere else. Both were declared safe from it this year, and the list is now 35 countries long.",
    ],
    careful:
      "Safe does not mean gone: it means too rare to threaten the public, and 28 countries are not there yet. In El Salvador, Timor-Leste and Namibia it was suspected, and surveys found that it was not a threat. Part of the fall in the numbers is better counting.",
    then: "In 2002 about 1.5 billion of us were at risk of it. By this March it was 92 million. The target is 2030.",
    some: {
      birds: 92,
      are: "all of us in 1500 BC",
    },
    sources: [
      {
        title: "12 reasons to be positive about global health",
        by: "World Health Organization",
        url: "https://www.who.int/news-room/spotlight/12-reasons-to-be-positive-about-global-health",
        on: "December 23, 2026",
        first: true,
      },
      {
        title: "Trachoma",
        by: "World Health Organization",
        url: "https://www.who.int/news-room/fact-sheets/detail/trachoma",
        on: "December 2, 2026",
        first: true,
      },
      {
        title: "Namibia eliminates trachoma as a public health problem",
        by: "WHO Regional Office for Africa",
        url: "https://afro.who.int/countries/namibia/news/namibia-eliminates-trachoma-public-health-problem",
        on: "December 2, 2026",
        first: true,
      },
      {
        title:
          "Prevalence of trachoma in four marakez of Elmenia and Bani Suef Governorates, Egypt",
        by: "Ophthalmic Epidemiology",
        url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6444193/",
        on: "December 2018",
      },
    ],
    picture: {
      shows:
        "An Egyptian amulet in the shape of an eye: turquoise glaze, a thick black brow, a white eye and a black pupil",
      credit: "The Metropolitan Museum of Art, New York",
      licence: "CC0 1.0",
      licenceUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
      page: "https://www.metmuseum.org/art/collection/search/561047",
      note: "The eye of Horus, worn in Egypt for protection, made between about 1080 and 664 BC. It is two and a half inches wide. Nothing ties this one to trachoma.",
      sky: {
        top: [0.86, 0.852, 0.81],
        low: [0.79, 0.795, 0.745],
      },
      night: 0,
    },
  },
  {
    id: "possum",
    name: "The pygmy long-fingered possum",
    wait: "6,000 years",
    years: 6000,
    before:
      "Science knew this possum only from bones, the newest 6,000 years old.",
    line: "It’s alive. A villager walked up holding one.",
    when: "Published March 6, 2026",
    day: "2026-03-06",
    where: "The Vogelkop, at the western end of New Guinea",
    what: [
      "This is the pygmy long-fingered possum. One finger on each hand is twice as long as the next. It was described in 1999 from bones found in a cave, and later books listed it as extinct. At ten one night in June 2023 a villager walked up to some visiting mammal watchers with a live one in his hand.",
      "They photographed it and let it go. In March a team led by Tim Flannery and Kristofer Helgen published the pictures, with a mother and young caught in 1992 that had sat in a university collection under another name. A second animal known only from old bones is alive there too: a glider, sacred to some of the clans, identified with the help of their elders. Rika Korain, a Maybrat woman, is one of the authors.",
    ],
    careful:
      "It was never gone: hunters there know how to catch it. A handbook had already said in 2015 that it was alive, and this is the full evidence.",
    then: "A wildlife fund is working with people there to protect the forest, which may be the last place it lives.",
    some: {
      birds: 29,
      are: "all of us in 4000 BC",
    },
    sources: [
      {
        title:
          "Found alive after 6,000 years: modern records of an ‘extinct’ Papuan marsupial, Dactylonax kambuayai",
        by: "Records of the Australian Museum",
        url: "https://journals.australian.museum/flannery-2026-rec-aust-mus-781-1734/",
        on: "March 6, 2026",
        first: true,
      },
      {
        title: "Marsupials found alive after 6,000 years of extinction",
        by: "Australian Museum",
        url: "https://australian.museum/about/organisation/media-centre/marsupials-rediscovered-vogelkop-papua/",
        on: "March 6, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "A small brown possum with a dark stripe along its back, climbing head first down a branch at night, with long thin fingers and one large dark eye",
      credit: "Carlos Bocos",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://journals.australian.museum/flannery-2026-rec-aust-mus-781-1734/",
      note: "This is the one he brought, on June 11, 2023. Cropped, and the dark below the branch made deeper to leave room for words.",
      sky: {
        top: [0.02, 0.034, 0.02],
        low: [0.024, 0.028, 0.016],
      },
      night: 1,
    },
  },
  {
    id: "cow",
    name: "A cow with a brush",
    wait: "10,000 years",
    years: 10000,
    before: "That’s how long we have kept cows.",
    line: "In January we learned that one of them uses a brush.",
    when: "Published January 19, 2026",
    day: "2026-01-19",
    where: "Austria",
    what: [
      "Veronika is a brown cow, and the farmer she lives with counts her as family. More than ten years ago he noticed her picking up sticks to scratch herself. A video of it reached a scientist in Vienna. She and a colleague came with a deck brush, laid it down pointing any which way, and wrote down what happened.",
      "Mostly she used the bristles for her back, and turned the brush around to use the smooth end for the softer parts underneath. She changed her grip, and she was gentler there. Using one tool in two ways like that had only been shown convincingly in ourselves and in chimpanzees.",
    ],
    careful:
      "It is one cow, and scratching yourself counts as a simpler kind of tool use. January is when it was published: the farmer already knew.",
    then: "The scientists suspect there are others, and are asking people who have seen a cow do this to write to them.",
    some: {
      birds: 7,
      are: "all of us in 8000 BC",
    },
    sources: [
      {
        title: "Flexible use of a multi-purpose tool by a cow",
        by: "Current Biology",
        url: "https://europepmc.org/article/MED/41558466",
        on: "January 19, 2026",
        first: true,
      },
      {
        title:
          "Austrian cow shows first case of flexible, multi-purpose tool use in cattle",
        by: "Cell Press",
        url: "https://www.eurekalert.org/news-releases/1111891",
        on: "January 19, 2026",
        first: true,
      },
      {
        title:
          "Modern taurine cattle descended from small number of near-eastern founders",
        by: "Molecular Biology and Evolution",
        url: "https://europepmc.org/article/MED/22422765",
        on: "March 14, 2012",
        first: true,
      },
    ],
    picture: {
      shows:
        "A brown cow with two pale horns, holding a long wooden brush in her mouth and scratching her belly with the end of its handle",
      credit: "Antonio J. Osuna-Mascaró and Alice M. I. Auersperg",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://commons.wikimedia.org/wiki/File:Veronika's_tooling_technique_and_targeted_areas_(cow_tools).jpg",
      note: "This is Veronika. She has been cut out of a figure in the study.",
      sky: {
        top: [0.035, 0.07, 0.045],
        low: [0.07, 0.115, 0.04],
      },
      night: 1,
    },
  },
  {
    id: "hand",
    name: "A hand on a cave wall",
    wait: "67,800 years",
    years: 67800,
    before:
      "Somebody held a hand to a wall, sprayed paint around it, and took the hand away.",
    line: "In January we learned it’s the oldest cave painting we know of.",
    when: "January 21, 2026",
    day: "2026-01-21",
    where: "Muna, an island off Sulawesi, Indonesia",
    what: [
      "What is left is a faded patch about 5½ by 4 inches (14 by 10 cm), with part of a palm and some of the fingers. A crust of calcite had grown over the paint. A little uranium in the crust has been decaying at a known rate, and it says the crust was there at least 67,800 years ago.",
      "The tip of one finger was made narrower on purpose, like a claw, and nobody knows why. The people who did it were probably close to the ancestors of the first Australians. By one demographer’s estimate there were fewer than a million of us then, everywhere: not quite one of the birds here.",
    ],
    careful:
      "The date is a minimum, for the crust over the paint, and a critic says that the method can overshoot. Whose hand it was can’t be proved: the team thinks one of our own species, because of that finger.",
    then: "The team expects more hands as old as this on the islands between there and New Guinea.",
    some: { birds: 1, are: "all of us in 65,800 BC" },
    sources: [
      {
        title: "Rock art from at least 67,800 years ago in Sulawesi",
        by: "Nature",
        url: "https://www.nature.com/articles/s41586-025-09968-y",
        on: "January 21, 2026",
        first: true,
      },
      {
        title:
          "World’s oldest rock art holds clues to early human migration to Australia",
        by: "Griffith University",
        url: "https://news.griffith.edu.au/2026/01/22/worlds-oldest-rock-art-holds-clues-to-early-human-migration-to-australia/",
        on: "January 22, 2026",
        first: true,
      },
      {
        title:
          "Scientists claimed the world’s oldest rock art is 67,800 years old. But is the science behind that estimate flawed?",
        by: "Live Science",
        url: "https://www.livescience.com/archaeology/scientists-claimed-the-worlds-oldest-rock-art-is-67-800-years-old-but-is-the-science-behind-that-estimate-flawed",
        on: "May 22, 2026",
      },
      {
        title:
          "Human populations and climate: Lessons from the past and future scenarios",
        by: "Comptes Rendus Géoscience",
        url: "https://comptes-rendus.academie-sciences.fr/geoscience/articles/en/10.1016/j.crte.2008.06.005/",
        on: "2008",
      },
    ],
    picture: {
      shows:
        "The outline of a hand and forearm on a cave wall: bare rock inside a cloud of red paint",
      credit: "Hiroki Ogawa",
      licence: "CC BY 3.0",
      licenceUrl: "https://creativecommons.org/licenses/by/3.0/",
      page: "https://commons.wikimedia.org/wiki/File:Cueva_de_las_Manos_Argentina_-_panoramio_(7).jpg",
      note: "This is another hand, in the Cueva de las Manos in Argentina, and at least 1,300 years old. The one on Muna is a faded patch, and its pictures are not free to use. Cropped.",
      sky: {
        top: [0.19, 0.068, 0.042],
        low: [0.115, 0.04, 0.026],
      },
      night: 1,
    },
  },
  {
    id: "asteroid",
    name: "Moving an asteroid",
    wait: "Always",
    years: 10000000000.0,
    before:
      "Nothing alive had ever measurably changed the way an asteroid goes around the Sun.",
    line: "Now we have: two of them, slowed by 1.7 inches an hour.",
    when: "March 6, 2026",
    day: "2026-03-06",
    where: "The asteroids Didymos and Dimorphos",
    what: [
      "In September 2022 NASA flew a spacecraft into Dimorphos, a rock 560 feet wide that circles a bigger one, Didymos. This March a paper showed that the hit had moved them both. Slowed a little, they go around about 1,200 feet nearer the Sun on average, and their year of 770 days is 0.15 seconds shorter.",
      "To measure that, volunteers around the world waited for the asteroid to pass in front of a star and make it blink out for a fraction of a second. They caught it 22 times. In November a European spacecraft, Hera, was near enough to see the damage: one face of Dimorphos is now a crater as wide as the rock.",
    ],
    careful:
      "Neither asteroid was ever going to hit us, and this could not have sent them our way. The push was in 2022; what came this year is the measurement.",
    then: "In January Hera is due to let go of two craft the size of shoeboxes, to go in closer.",
    sources: [
      {
        title:
          "NASA’s DART Mission Changed Orbit of Asteroid Didymos Around Sun",
        by: "NASA",
        url: "https://www.nasa.gov/missions/dart/nasas-dart-mission-changed-orbit-of-asteroid-didymos-around-sun/",
        on: "March 6, 2026",
        first: true,
      },
      {
        title:
          "Direct detection of an asteroid’s heliocentric deflection: The Didymos system after DART",
        by: "Science Advances",
        url: "https://doi.org/10.1126/sciadv.aea4259",
        on: "March 6, 2026",
        first: true,
      },
      {
        title:
          "Hera reveals stadium-sized asteroid crater from spacecraft impact",
        by: "European Space Agency",
        url: "https://www.esa.int/articles/about-us/directorates/operations/space-safety/hera/hera-reveals-stadium-sized-asteroid-crater-left-after-spacecraft-impact",
        on: "November 25, 2026",
        first: true,
      },
      {
        title: "Didymos-Dimorphos System on October 11",
        by: "NASA",
        url: "https://science.nasa.gov/asset/hubble/didymos-dimorphos-system-on-october-11/",
        on: "October 20, 2022",
        first: true,
      },
    ],
    picture: {
      shows:
        "A bright white point in black space with a long blue tail, like a comet",
      credit:
        "NASA, ESA, STScI, Jian-Yang Li (PSI); image processing: Joseph DePasquale",
      licence: "No copyright claimed",
      licenceUrl: "https://www.stsci.edu/copyright",
      page: "https://science.nasa.gov/asset/hubble/didymos-dimorphos-system-on-october-11/",
      note: "The Hubble telescope took this 15 days after the hit. The bright point is both asteroids. The tail is dust and rock knocked out of the small one, and throwing it off doubled the push. The blue was added to a black and white picture.",
      sky: {
        top: [0.004, 0.017, 0.044],
        low: [0.004, 0.019, 0.05],
      },
      night: 1,
    },
  },
  {
    id: "hearing",
    name: "A medicine for hearing",
    wait: "Always",
    years: 10000000000.0,
    before:
      "There had never been an approved medicine that lets a child born deaf hear.",
    line: "In April came the first, for some children with one rare kind of deafness.",
    when: "April 23, 2026",
    day: "2026-04-23",
    where: "United States",
    what: [
      "In one inherited kind of deafness the ear picks up sound but cannot pass it to the nerve, because a single gene does not work. Otarmeni, given once by surgery, carries a working copy into the inner ear. The United States approved it in April. Until then the only approved way to hear was a device, the cochlear implant.",
      "Of the 20 children whose results could be judged, 16 came to hear better. Nine could hear soft speech, and three of those a whisper. In a separate trial in China, of a different product, hearing came to 90 percent of 42 people, and in those followed longest it was still there after two and a half years.",
    ],
    careful:
      "Children in trials had come to hear with it, or with others like it, since 2023. This is one inherited kind of deafness, about 50 babies a year in the United States, and the medicine did not work for every child. Many deaf people do not think of deafness as something to fix, and the National Association of the Deaf firmly opposes this use of gene therapy.",
    then: "The maker must follow at least 30 children for two years, to show that the hearing lasts.",
    sources: [
      {
        title:
          "FDA Approves First-Ever Gene Therapy for Treatment of Genetic Hearing Loss Under National Priority Voucher Program",
        by: "US Food and Drug Administration",
        url: "https://www.fda.gov/news-events/press-announcements/fda-approves-first-ever-gene-therapy-treatment-genetic-hearing-loss-under-national-priority-voucher",
        on: "April 23, 2026",
        first: true,
      },
      {
        title: "Summary Basis for Regulatory Action: Otarmeni",
        by: "US Food and Drug Administration",
        url: "https://www.fda.gov/media/192364/download",
        on: "April 22, 2026",
        first: true,
      },
      {
        title:
          "Multicentre gene therapy for OTOF-related deafness followed up to 2.5 years",
        by: "Nature",
        url: "https://www.nature.com/articles/s41586-026-10393-y",
        on: "April 22, 2026",
        first: true,
      },
      {
        title: "Standing Our Ground: NAD Principles on Gene Therapy",
        by: "National Association of the Deaf",
        url: "https://nad.org/standing-our-ground-nad-principles-on-gene-therapy/",
        on: "May 7, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "The spiral of an inner ear with its lid taken off, seen through an electron microscope. Rows of tiny hair cells run along the coils.",
      credit: "Prof. Andrew Forge, Wellcome Collection",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://wellcomecollection.org/works/evpafmcu",
      note: "This is a guinea pig’s inner ear, which is built like ours. The single inner row of cells along the coils is the kind the medicine goes into.",
      sky: {
        top: [0.075, 0.08, 0.095],
        low: [0.12, 0.125, 0.14],
      },
      night: 1,
    },
  },
];

export const NEXT: Next[] = [
  {
    id: "count",
    name: "Counting India",
    wait: "By March 5",
    by: "2027-03-05",
    firm: "planned",
    before: "Nobody has counted everyone in India since 2011.",
    line: "More than one in six of us are getting a knock on the door.",
    when: "House to house until February 28, 2027",
    where: "India",
    what: [
      "India used to count its people every ten years. The pandemic put off the one due in 2021. This time the counting of people started in the snowbound north in September, and in four more states in December. Most of the country is visited from January 25 to February 28, 2027, with a last check until March 5.",
      "The United Nations puts India at 1.48 billion people, which is 1,477 of our 8,300 birds. About three million of them go from house to house and take down the answers in an app, though a family can also fill them in online. The government calls it the largest census in the world.",
    ],
    careful:
      "Dates can still move, and one state, Manipur, has none yet. The totals come later. It will also ask everybody’s caste, which no census has done since independence.",
    sources: [
      {
        title: "Census 2027: India’s First Digital Enumeration Exercise",
        by: "Press Information Bureau, Government of India",
        url: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2255461",
        on: "April 25, 2026",
        first: true,
      },
      {
        title:
          "Self-Enumeration process for 2nd phase of Census 2027 commences in four states",
        by: "Akashvani News (All India Radio)",
        url: "https://newsonair.gov.in/self-enumeration-process-for-2nd-phase-of-census-2027-commences-in-four-states/",
        on: "November 16, 2026",
      },
      {
        title:
          "Population census from Jan 25 to Feb 28, 2027, reference date March 1",
        by: "The Pioneer",
        url: "https://dailypioneer.com/india/population-census-from-jan-25-to-feb-28-2027-reference-date-march-1",
        on: "October 30, 2026",
      },
      {
        title:
          "Population, including UN projections (World Population Prospects 2024)",
        by: "United Nations, via Our World in Data",
        url: "https://ourworldindata.org/grapher/population-with-un-projections",
        on: "2024",
      },
    ],
    picture: {
      shows:
        "India at night from space, its cities and roads picked out in gold against a dark blue land and a black sea",
      credit: "NASA Earth Observatory",
      licence: "Public domain",
      licenceUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      page: "https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/",
      note: "Put together from many clear nights in 2016. The lights of India’s neighbors are in it too.",
      sky: {
        top: [0.03, 0.03, 0.08],
        low: [0.014, 0.014, 0.04],
      },
      night: 1,
    },
  },
  {
    id: "genes",
    name: "Editing genes inside the body",
    wait: "By March 10",
    by: "2027-03-10",
    firm: "planned",
    before:
      "Gene editing has meant taking cells out, changing them and putting them back.",
    line: "The US is due to decide on the first medicine that does it inside the body.",
    when: "By March 10, 2027",
    where: "United States",
    what: [
      "Hereditary angioedema makes parts of the body swell up again and again, and it can kill. The medicine is called lonvo-z. It is one drip into a vein: tiny balls of fat carry the gene editor to the liver, where it breaks the gene for a protein that sets off the swelling.",
      "In a trial of 80 people, those who got it had 87 percent fewer attacks than those given a placebo. A baby in the United States was treated inside the body in 2025, with a medicine made for him alone. This one would be the first to be approved, for anyone with the disease from the age of 16.",
    ],
    careful:
      "The date is the one the agency has set itself, and the answer may be no. An edit cannot be undone. In 2025 a person given a sister drug from the same maker had a severe liver reaction and died days later, of a burst ulcer, the trial’s doctor said.",
    sources: [
      {
        title:
          "Lonvoguran Ziclumeran: In Vivo CRISPR Gene Editing in Hereditary Angioedema",
        by: "Cohn and others, New England Journal of Medicine",
        url: "https://pubmed.ncbi.nlm.nih.gov/42294842/",
        on: "June 13, 2026",
        first: true,
      },
      {
        title: "Lonvo-z BLA Accepted by FDA With Priority Review for HAE",
        by: "HCPLive",
        url: "https://www.hcplive.com/view/lonvo-z-bla-accepted-fda-priority-review-hae",
        on: "September 8, 2026",
      },
      {
        title: "CRISPR Clinical Trials: A 2026 Update",
        by: "Innovative Genomics Institute",
        url: "https://innovativegenomics.org/news/crispr-clinical-trials-2026/",
        on: "March 23, 2026",
      },
      {
        title: "Annual report for 2025 (Form 10-K)",
        by: "Intellia Therapeutics",
        url: "https://www.sec.gov/Archives/edgar/data/1652130/000119312526076550/ntla-20251231.htm",
        first: true,
      },
    ],
    picture: {
      shows:
        "A model of DNA standing upright on black: two blue-green strands wound around each other, with gold rungs between them.",
      credit: "Peter Artymiuk, Wellcome Collection",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://wellcomecollection.org/works/tuhg2ygg",
      note: "A model drawn by computer, true to the proportions of the real thing. DNA is far too small to photograph like this.",
      sky: {
        top: [0.012, 0.03, 0.045],
        low: [0.02, 0.05, 0.075],
      },
      night: 1,
    },
  },
  {
    id: "star",
    name: "An exploding star, again",
    wait: "By early March",
    by: "2027-03-10",
    firm: "hoped for",
    before: "In 2025 we saw a star explode, seven billion years after it did.",
    line: "We should see it again. Some of its light took a longer road.",
    when: "Between now and early March 2027",
    where: "Behind a cluster of galaxies called MACS J0417",
    what: [
      "The star blew up when the universe was about half the age it is now. A huge cluster of galaxies lies between it and us, and bends its light toward us along several roads of different lengths. In October 2025 the Webb telescope saw that the explosion had arrived by one of them.",
      "The light on a longer road is still coming. The picture is the galaxy it came from, stretched by the bending into a question mark. The explosion was at one end of the curve, and should turn up next where it bends down. Webb is due to look three times between January 14 and February 24.",
    ],
    careful:
      "The date is a prediction, and this has worked only once before, with a supernova called Refsdal. The star blew up once; what comes twice is our view of it.",
    then: "How late it is will help to measure how fast the universe is growing. Another, called Ares, is due back in about 60 years.",
    sources: [
      {
        title:
          "Catching the reappearance of strongly lensed supernova with a 1+ year time-delay (Webb program 12781)",
        by: "Space Telescope Science Institute",
        url: "https://www.stsci.edu/jwst-program-info/download/jwst/pdf/12781/",
        on: "December 14, 2026",
        first: true,
      },
      {
        title: "The Strongly Lensed Supernova Pantheon as Revealed by JWST",
        by: "VENUS team",
        url: "https://jwst-venus.github.io/news/news_20260107.html",
        on: "January 7, 2026",
        first: true,
      },
      {
        title: "NASA’s Hubble Seeks Lensed Supernova, Marks 200,000 Orbits",
        by: "NASA",
        url: "https://science.nasa.gov/missions/hubble/NASAs-hubble-seeks-lensed-supernova-marks-200000-orbits/",
        on: "September 23, 2026",
        first: true,
      },
      {
        title:
          "NASA’s Webb Reveals Distorted Galaxy Forming Cosmic Question Mark",
        by: "NASA",
        url: "https://science.nasa.gov/missions/webb/nasas-webb-reveals-distorted-galaxy-forming-cosmic-question-mark/",
        on: "September 4, 2024",
        first: true,
      },
    ],
    picture: {
      shows:
        "A pink and orange galaxy, smeared by gravity into the shape of a question mark, among other galaxies",
      credit:
        "NASA, ESA, CSA, STScI, Vicente Estrada-Carpenter (Saint Mary’s University); image processing: Joseph DePasquale (STScI)",
      licence: "No copyright claimed",
      licenceUrl: "https://www.stsci.edu/copyright",
      page: "https://science.nasa.gov/asset/webb/question-mark-galaxy-nircam-image/",
      note: "The galaxy the star was in, photographed before anyone saw the explosion. The dot of the question mark is another galaxy that happens to be there.",
      sky: {
        top: [0.05, 0.042, 0.05],
        low: [0.05, 0.038, 0.046],
      },
      night: 1,
    },
  },
  {
    id: "tumor",
    name: "A medicine for one tumor",
    wait: "By June\u00a028",
    by: "2027-06-28",
    firm: "planned",
    before:
      "A cancer medicine made to match your own tumor, and nobody else’s.",
    line: "The US is due to decide whether doctors may use it.",
    when: "By June 28, 2027",
    where: "United States",
    what: [
      "After a melanoma has been cut out, its genes are read and compared with the patient’s own. Then a strand of mRNA is written that shows the immune system up to 34 marks found only on that tumor, so that it can find whatever was left behind.",
      "In a trial of 1,137 people everyone had the usual immune drug, and two in three had this as well. Two years on, 82 percent of those who had both were alive with no sign of the cancer coming back, against 70 percent of the others. It would be the first mRNA medicine for cancer the US has approved.",
    ],
    careful:
      "The date is the one the agency has set itself, and the answer may be no. It has not yet been shown to help people live longer: that will take more years of following them.",
    then: "The same method is being tried against cancers of the lung and the kidney.",
    sources: [
      {
        title:
          "Merck and Moderna Receive U.S. FDA Priority Review for Intismeran Autogene Plus KEYTRUDA (pembrolizumab) as Adjuvant Therapy for Completely Resected Stage IIB-IV Melanoma",
        by: "Merck",
        url: "https://www.merck.com/news/merck-and-moderna-receive-u-s-fda-priority-review-for-intismeran-autogene-plus-keytruda-pembrolizumab-as-adjuvant-therapy-for-completely-resected-stage-iib-iv-melanoma/",
        on: "December 22, 2026",
        first: true,
      },
      {
        title:
          "Intismeran Autogene plus Pembrolizumab for Resected Stage IIB to IV Melanoma",
        by: "Long and others, New England Journal of Medicine",
        url: "https://pubmed.ncbi.nlm.nih.gov/43013837/",
        on: "November 11, 2026",
        first: true,
      },
      {
        title:
          "Adjuvant Intismeran Autogene Plus Pembrolizumab Improves RFS and DMFS in Melanoma",
        by: "OncLive",
        url: "https://www.onclive.com/view/adjuvant-intismeran-autogene-plus-pembrolizumab-improves-rfs-and-dmfs-in-melanoma",
        on: "October 24, 2026",
      },
    ],
    picture: {
      shows:
        "One melanoma cell becoming two: a pair of glowing round cells, green at the rim and blue inside, still joined by a thin bridge, on black.",
      credit: "Paul J. Smith and Rachel Errington, Wellcome Collection",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://wellcomecollection.org/works/nj4wybcn",
      note: "A melanoma cell in a laboratory, not one from the trial, at the moment it becomes two. This is what the medicine is meant to stop.",
      sky: {
        top: [0.012, 0.012, 0.02],
        low: [0.03, 0.016, 0.04],
      },
      night: 1,
    },
  },
  {
    id: "eclipse",
    name: "The long eclipse",
    wait: "August 2",
    by: "2027-08-02",
    firm: "certain",
    before: "No total eclipse will last longer than this one until 2114.",
    line: "The Moon will cover the Sun for more than six minutes.",
    when: "August 2, 2027",
    where: "Southern Spain to Somalia",
    what: [
      "The Moon’s shadow will come in from the Atlantic, cross the south of Spain, the top of Africa, Saudi Arabia, Yemen and the tip of Somalia, and leave over the Indian Ocean. The Sun will be gone for longest over Egypt, near the Nile: 6 minutes and 23 seconds.",
      "The last one to go on longer was in 2009 and the next is in 2114, so for almost everyone alive now this is the longest there will be. Spain had the one in this picture, in August 2026. It gets its second within a year, and then no total one until 2053.",
    ],
    careful:
      "The day, the path and the length are certain; the weather is not. More than six minutes is for the middle of the path, from the coast of Libya to the edge of Yemen, and in Spain it is under five. Look at it only through eclipse glasses, except while the Moon covers the Sun completely.",
    sources: [
      {
        title: "Future Eclipses",
        by: "NASA",
        url: "https://science.nasa.gov/eclipses/future-eclipses/",
        first: true,
      },
      {
        title: "Catalog of Solar Eclipses: 2001 to 2100",
        by: "NASA",
        url: "https://eclipse.gsfc.nasa.gov/SEcat5/SE2001-2100.html",
        first: true,
      },
      {
        title: "Catalog of Solar Eclipses: 2101 to 2200",
        by: "NASA",
        url: "https://eclipse.gsfc.nasa.gov/SEcat5/SE2101-2200.html",
        first: true,
      },
      {
        title: "Total solar eclipse, August 2, 2027",
        by: "Instituto Geográfico Nacional, Spain",
        url: "https://astronomia.ign.es/en/web/guest/eclipses-de-sol-y-luna/eclipse-total-sol-de-2-de-agosto-2027",
        first: true,
      },
      {
        title: "Path of the Total Solar Eclipse of 2027 Aug 02",
        by: "NASA",
        url: "https://eclipse.gsfc.nasa.gov/SEpath/SEpath2001/SE2027Aug02Tpath.html",
        first: true,
      },
    ],
    picture: {
      shows:
        "A total solar eclipse: the black disc of the Moon with a golden glow all around it",
      credit: "NASA/Bill Ingalls",
      licence: "Not under copyright in the US",
      licenceUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      page: "https://images.nasa.gov/details/NHQ202608120204",
      note: "This is the eclipse of August 12, 2026, seen from San Millán de los Caballeros in Spain.",
      sky: {
        top: [0.056, 0.041, 0.034],
        low: [0.054, 0.039, 0.031],
      },
      night: 1,
    },
  },
  {
    id: "trojans",
    name: "Jupiter’s Trojans",
    wait: "August 11",
    by: "2027-08-11",
    firm: "planned",
    before:
      "The asteroids that share Jupiter’s path have only ever been dots to us.",
    line: "A spacecraft called Lucy will see one up close for the first time.",
    when: "August 11, 2027",
    where: "Five times as far from the Sun as we are",
    what: [
      "Thousands of asteroids go around the Sun on the same path as Jupiter, in two swarms, one ahead of it and one behind. They are left over from when the giant planets were made, more than four billion years ago. The first was found in 1906, and nothing of ours has ever been to one.",
      "Lucy, named after a fossil ancestor of ours, left Florida in October 2021 and has come more than 2.2 billion miles. On August 11 it will pass Eurybates, which is about 40 miles wide, with a few hours to look. It will not stop. It has four more to pass after that, the last in 2033.",
    ],
    careful:
      "This is a fly-by and not a landing, and the date is a plan. Lucy is already among them, but they are so far apart that it still sees only points of light.",
    then: "In September it passes the next one, Polymele.",
    sources: [
      {
        title:
          "NASA’s Lucy Reaches Trojan Asteroid Region 5 Years After Launch",
        by: "NASA",
        url: "https://science.nasa.gov/blogs/lucy/2026/10/28/nasas-lucy-reaches-trojan-asteroid-region-5-years-after-launch/",
        on: "October 28, 2026",
        first: true,
      },
      {
        title: "Lucy Mission: Frequently Asked Questions",
        by: "NASA",
        url: "https://science.nasa.gov/mission/lucy/frequently-asked-questions/",
        first: true,
      },
      {
        title: "588 Achilles, in the Small-Body Database",
        by: "NASA Jet Propulsion Laboratory",
        url: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=588",
        first: true,
      },
      {
        title: "3548 Eurybates, in the Small-Body Database",
        by: "NASA Jet Propulsion Laboratory",
        url: "https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=3548",
        first: true,
      },
    ],
    picture: {
      shows:
        "A thin curve of white light climbing from the horizon through a cloudy night sky, with its reflection in the water",
      credit: "NASA/Bill Ingalls",
      licence: "Not under copyright in the US",
      licenceUrl: "https://www.nasa.gov/nasa-brand-center/images-and-media/",
      page: "https://images.nasa.gov/details/NHQ202110160003",
      note: "This is Lucy leaving Florida on October 16, 2021, in one exposure of two and a half minutes. Nobody has a close picture of a Trojan asteroid yet.",
      sky: {
        top: [0.085, 0.07, 0.055],
        low: [0.09, 0.08, 0.066],
      },
      night: 1,
    },
  },
  {
    id: "born",
    name: "130 million of us",
    wait: "All year",
    by: "2027-12-31",
    firm: "expected",
    before: "By the end of 2027 there should be 8.4 billion of us.",
    line: "About 130 million of us will see the world for the first time.",
    when: "2027",
    where: "Everywhere",
    what: [
      "The United Nations expects about 132.6 million of us to be born in 2027. That is 363,000 a day, or about four every second. About 65 million of us will die in the same year, so by the end of it the flock on this page should be 68 birds bigger.",
      "They will be the first of us to have missed 2026. To them, the waits that ended this year will always have been over. Not everybody who hopes for a child has one: the World Health Organization found that about one in six adults has trouble having one at some point in life.",
    ],
    careful:
      "This is a projection. The UN gives it a 95 percent chance of being between 125 and 139 million, and nobody knows to the nearest million how many of us were born this year, either.",
    then: "The UN will publish its next estimate of all of us on July 11, 2027.",
    sources: [
      {
        title:
          "World Population Prospects 2024: births, deaths and population, medium variant",
        by: "United Nations Population Division",
        url: "https://population.un.org/wpp/",
        on: "July 2024",
        first: true,
      },
      {
        title: "World Population Prospects 2024: interim update, release note",
        by: "United Nations Population Division",
        url: "https://population.un.org/wpp/assets/Files/WPP2024_Release-Note-rev1.pdf",
        on: "January 19, 2026",
        first: true,
      },
      {
        title: "1 in 6 people globally affected by infertility",
        by: "World Health Organization",
        url: "https://www.who.int/news/item/04-04-2023-1-in-6-people-globally-affected-by-infertility",
        on: "April 4, 2023",
        first: true,
      },
      {
        title: "Births and deaths per year",
        by: "Our World in Data",
        url: "https://ourworldindata.org/grapher/births-and-deaths-projected-to-2100",
      },
    ],
    picture: {
      shows:
        "Two hands, one inside the other, holding the bare feet of a newborn baby, in black and white",
      credit: "Christine Szeto",
      licence: "CC BY 2.0",
      licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
      page: "https://www.flickr.com/photos/christines/307338203/",
      note: "Taken in November 2006. Black has been added below the hands, where the picture is black already.",
      sky: {
        top: [0.047, 0.031, 0.035],
        low: [0.047, 0.031, 0.035],
      },
      night: 1,
    },
  },
  {
    id: "home",
    name: "Salmon, coming home",
    wait: "Autumn",
    by: "2027-12-31",
    firm: "hoped for",
    before:
      "We took four dams off a river. The first salmon to hatch above them are out at sea.",
    line: "In autumn 2027 they should start coming home.",
    when: "From about September 2027",
    where: "The Klamath River, Oregon and California",
    what: [
      "The last of four dams on the Klamath came down by October 2024, and that same autumn salmon swam past and laid their eggs. In 2025 about 65,000 young ones were counted in a single creek that a dam used to shut off. They go down to the Pacific, and most Chinook here come back when they are three.",
      "If they do, the ones from farthest up will be the first in over a hundred years to hatch there, go to sea and come home. Nobody carries them and nobody shows them the way. They seem to steer across the ocean by the Earth’s magnetism, and then to find their own stream by its smell.",
    ],
    careful:
      "This is worked out from how Chinook usually live, and nobody has promised it. A few may have come back already, at two years old, and others will wait until 2028.",
    then: "The ones that hatched at the top of the river in 2026 are due from autumn 2028.",
    sources: [
      {
        title: "‘Salmon Everywhere’ One Year After Klamath Dam Removal",
        by: "California Department of Fish and Wildlife",
        url: "https://wildlife.ca.gov/News/Archive/salmon-everywhere-one-year-after-klamath-dam-removal",
        on: "November 18, 2025",
        first: true,
      },
      {
        title:
          "Rewilding the upper Klamath River Basin: rapid recolonization of Chinook salmon following the world’s largest dam removal",
        by: "Scientific Reports",
        url: "https://www.nature.com/articles/s41598-026-65437-0",
        on: "August 27, 2026",
        first: true,
      },
      {
        title:
          "How do salmon know where their home is when they return from the ocean?",
        by: "U.S. Geological Survey",
        url: "https://www.usgs.gov/faqs/how-do-salmon-know-where-their-home-when-they-return-ocean",
        first: true,
      },
      {
        title:
          "Klamath River temperatures changed dramatically after dam removal. That’s helping salmon swim farther upstream",
        by: "Oregon Public Broadcasting",
        url: "https://www.opb.org/article/2025/10/28/klamath-river-temperatures-dam-removal-salmon-upstream/",
        on: "October 28, 2025",
      },
    ],
    picture: {
      shows:
        "A dark, heavy salmon in mid-air, leaping up a slope of white water",
      credit: "Laura Mahoney/USFWS",
      licence: "Public domain",
      licenceUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      page: "https://www.flickr.com/photos/usfws_pacificsw/51163352177/",
      note: "A grown Chinook jumping at a dam; which dam is not given. It is not one of these.",
      sky: {
        top: [0.62, 0.74, 0.86],
        low: [0.8, 0.87, 0.94],
      },
      night: 0,
    },
  },
  {
    id: "sweden",
    name: "Cervical cancer, in Sweden",
    wait: "By December 31",
    by: "2027-12-31",
    firm: "hoped for",
    before:
      "Cervical cancer is caused by a virus, and there is a vaccine against it.",
    line: "Sweden hopes to make it rare by the end of 2027.",
    when: "December 31, 2027",
    where: "Sweden",
    what: [
      "Nearly every case begins with HPV, a virus that almost all of us catch at some point. Sweden vaccinates its children against it in fifth grade, and offers the vaccine to everyone up to 26. Women from 23 to 70 are tested for the virus, so that whatever it has started can be treated before it becomes cancer.",
      "In 2020 this cancer struck 12 women in every 100,000. In 2025 it was 7. The goal is fewer than 4 by the end of 2027, which is what the World Health Organization means when it says eliminated. Joakim Dillner, who leads the research, says that Sweden will get there in 2027 if the pace holds.",
    ],
    careful:
      "Eliminated does not mean none, which is why this page says rare. Sweden may well need longer, because the drop slowed in 2025, and Australia could still get there first.",
    then: "The rest of the world. This cancer still kills about 280,000 women a year, and 166 countries now give the vaccine as a matter of course.",
    sources: [
      {
        title:
          "Färre drabbas av livmoderhalscancer – arbetet för att nå fler fortsätter (Fewer get cervical cancer; the work to reach more goes on)",
        by: "Regional Cancer Centres in Sweden",
        url: "https://via.tt.se/pressmeddelande/4670239/farre-drabbas-av-livmoderhalscancer-arbetet-for-att-na-fler-fortsatter?publisherId=3237111&lang=sv",
        on: "December 3, 2026",
        first: true,
      },
      {
        title:
          "Projekt för snabbare eliminering av livmoderhalscancer tar nästa steg (Project to eliminate cervical cancer faster takes its next step)",
        by: "Karolinska University Hospital",
        url: "https://www.karolinska.se/om-oss/centrala-nyheter/2025/08/projekt-for-snabbare-eliminering-av-livmoderhalscancer-tar-nasta-steg/",
        on: "August 2025",
        first: true,
      },
      {
        title: "Cervical cancer",
        by: "World Health Organization",
        url: "https://www.who.int/news-room/fact-sheets/detail/cervical-cancer",
        on: "November 10, 2026",
        first: true,
      },
      {
        title: "2026 Cervical Cancer Elimination Progress Report",
        by: "C4, Australia",
        url: "https://report.cervicalcancercontrol.org.au/",
        on: "November 16, 2026",
        first: true,
      },
      {
        title: "For the first time in history, the end of a cancer is in sight",
        by: "Tedros Adhanom Ghebreyesus of the World Health Organization, and others, in Al Majalla",
        url: "https://en.majalla.com/node/334221/opinion/first-time-history-end-cancer-sight",
        on: "November 17, 2026",
        first: true,
      },
    ],
    picture: {
      shows:
        "Under a microscope, one green cell pulling itself apart into two, each half with its own red bundle of chromosomes",
      credit: "Kevin Mackenzie, University of Aberdeen",
      licence: "CC BY 4.0",
      licenceUrl: "https://creativecommons.org/licenses/by/4.0/",
      page: "https://wellcomecollection.org/works/h679ycue",
      note: "A cell of this cancer, dividing. It descends from the tumor that killed Henrietta Lacks in 1951. Nobody had asked her. Her cells helped to make the vaccine.",
      sky: {
        top: [0.006, 0.012, 0.009],
        low: [0.01, 0.018, 0.014],
      },
      night: 1,
    },
  },
  {
    id: "organ",
    name: "The concert that ends in 2640",
    wait: "October 5",
    by: "2027-10-05",
    firm: "planned",
    before:
      "A church in Germany is giving a concert that ends in the year 2640.",
    line: "The next thing on the program is that one note will stop.",
    when: "October 5, 2027",
    where: "Halberstadt, Germany",
    what: [
      "John Cage wrote a piece for organ, to be played as slowly as possible. In Halberstadt they took him at his word, and worked out a performance that lasts 639 years. It began on September 5, 2001, with a rest, so for the first seventeen months there was nothing to hear but the bellows.",
      "The note that will stop has been sounding since 2020. For the latest change, in August, more than 150 people squeezed into the church. Tickets for the final night, September 4, 2640, are already on sale. “Can’t make it on that date?” the organizers write. “Something else has come up? No problem. The ticket is transferable. Just invite your descendants.”",
    ],
    careful:
      "Cage asked only for slow and soft; the 639 years were chosen by others, after he died. The project’s own website wonders if they have been too impatient, and are 11 months ahead.",
    then: "When that note stops there will be 612 years to go. If they make it, they say, the church will have known its longest peace.",
    sources: [
      {
        title: "Projekt",
        by: "John Cage Organ Art Project Halberstadt",
        url: "https://www.aslsp.org/das-projekt.html",
        on: "read December 30, 2026",
        first: true,
      },
      {
        title: "The Final Ticket",
        by: "John Cage Organ Art Project Halberstadt",
        url: "https://www.aslsp.org/the_final_ticket.html",
        on: "read December 30, 2026",
        first: true,
      },
      {
        title:
          "This organ will play one composition until 2640. It’s redefining how slowly music can be played.",
        by: "Associated Press, at Anchorage Daily News",
        url: "https://www.adn.com/arts/music/2026/08/05/this-organ-will-play-one-composition-until-2640-its-redefining-how-slowly-music-can-be-played/",
        on: "August 5, 2026",
      },
    ],
    picture: {
      shows:
        "A small wooden organ in the dark, with three metal pipes shining in it and three small white bags hanging from its keys",
      credit: "Wikipedia-ce",
      licence: "Public domain",
      page: "https://commons.wikimedia.org/wiki/File:HalberstadtBurchardiChurchOrganForOrgan2ASLSP.jpg",
      note: "An old picture, from about January 2006, when it had three pipes. It has eight now.",
      sky: {
        top: [0.075, 0.072, 0.07],
        low: [0.05, 0.047, 0.045],
      },
      night: 1,
    },
  },
];
