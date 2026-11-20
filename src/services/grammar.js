// One grammar point per lesson, A2 → B1, in the order a typical
// general-English course would teach them, matched to each lesson's topic.

const g = (title, ru, example) => ({ title, ru, example })

export const GRAMMAR = {
  // Daily Life
  u1l1: g('Present Simple', 'настоящее простое: привычки, he/she + -s', 'I wake up at 7. She gets up at 6.'),
  u1l2: g('Adverbs of frequency', 'always, usually, sometimes, never — перед глаголом', 'I usually go to bed at 11. I am never late.'),
  u1l3: g('There is / There are', 'есть, находится', 'There is a big window. There are two bedrooms.'),
  u1l4: g("Possessive 's and my/his/her", "чей: 's и притяжательные местоимения", "My sister's husband is a doctor. Their house is big."),
  u1l5: g('used to', 'раньше (а теперь нет)', 'I used to get up late, but now I get up at 6.'),
  u1l6: g('Present Continuous vs Present Simple', 'сейчас vs обычно', "I'm watching a series now. I usually watch TV in the evening."),

  // Food & Eating
  u2l1: g('some / any, much / many', 'исчисляемые и неисчисляемые', 'Is there any milk? There are many apples but not much bread.'),
  u2l2: g('Imperatives + first, then, after that', 'инструкции: повелительное наклонение', 'First, boil the water. Then add the pasta.'),
  u2l3: g("Can I...? / Could I...? / I'd like...", 'вежливые просьбы', "Could I have the bill, please? I'd like a coffee."),
  u2l4: g('too much / too many / not enough', 'слишком много / недостаточно', "I eat too much sugar. I don't drink enough water."),
  u2l5: g('like / love / hate + -ing, prefer', 'выражение вкусов', "I love cooking. I prefer tea to coffee."),
  u2l6: g('Comparatives', 'сравнение: -er / more', 'Thai food is spicier than Italian food. It is more traditional.'),

  // Getting Around
  u3l1: g('It takes + time', 'сколько времени занимает', 'It takes 20 minutes to get to work by bus.'),
  u3l2: g('Prepositions of place', 'next to, opposite, between, on the corner', 'The bank is opposite the station, next to the café.'),
  u3l3: g("must / mustn't / have to / don't have to", 'обязанность и запрет', "You must stop at a red light. You don't have to pay for parking here."),
  u3l4: g('Past Simple', 'прошедшее простое: -ed и неправильные глаголы', 'I missed the bus, so I took a taxi.'),
  u3l5: g('going to vs will', 'планы vs решение в момент речи', "I'm going to visit Rome. — It's raining! I'll take a taxi."),
  u3l6: g('Past Continuous + Past Simple', 'процесс в прошлом, который прервали', 'I was waiting for the train when they cancelled it.'),

  // Shopping
  u4l1: g('this / that / these / those', 'указательные местоимения', 'How much is this bag? Can I try those shoes?'),
  u4l2: g('too / enough', 'слишком / достаточно', "This jacket is too big. These jeans aren't long enough."),
  u4l3: g('Superlatives', 'превосходная степень: the -est / the most', 'This is the cheapest shop. That was the most expensive dress.'),
  u4l4: g('Present Perfect (results)', 'результат к настоящему: have + V3', "I've ordered a new phone. It hasn't arrived yet."),
  u4l5: g('a lot of / a few / a little', 'количество', "I've got a few coins and a little money in my bank account."),
  u4l6: g('enjoy / avoid / mind + -ing', 'глаголы, после которых -ing', 'I enjoy shopping online. I avoid buying things I don\'t need.'),

  // Work & Career
  u5l1: g('Present Perfect + for / since', 'как долго: for (срок), since (с момента)', "I've worked here for two years / since 2023."),
  u5l2: g('Present Continuous for plans', 'договорённости на будущее', "I'm meeting my boss tomorrow at 10."),
  u5l3: g('can / could / be able to', 'умение сейчас и в прошлом', 'I can speak two languages. I could swim when I was five.'),
  u5l4: g('want / hope / plan + to', 'желания и цели + инфинитив', 'I want to get a promotion. I hope to work abroad.'),
  u5l5: g('First Conditional', 'если ... то (реальное будущее)', "If I work overtime, I'll be tired tomorrow."),
  u5l6: g('-ing as a subject', 'герундий в начале предложения', 'Working from home is comfortable. Sitting all day is bad for you.'),

  // Health
  u6l1: g("have got / feel + adjective", 'симптомы и самочувствие', "I've got a headache. I feel sick."),
  u6l2: g("should / shouldn't", 'советы', "You should rest. You shouldn't go to work today."),
  u6l3: g('Adjectives vs adverbs', 'good — well, bad — badly', 'I sleep well. She is a good sleeper.'),
  u6l4: g('play / go / do + sport', 'какой глагол со спортом', 'I play football, go swimming and do yoga.'),
  u6l5: g('-ed vs -ing adjectives', 'bored vs boring', "I'm bored. This film is boring."),
  u6l6: g('Zero Conditional', 'если ... то (всегда правда)', 'If you sleep well, you feel better.'),

  // Technology
  u7l1: g('Present Perfect + just / already / yet', 'только что / уже / ещё', "I've just charged my phone. Have you updated it yet?"),
  u7l2: g('Questions with do / does', 'построение вопросов', 'How often do you download films? Does she stream music?'),
  u7l3: g('and / but / because / so', 'связки в предложении', "I post photos because I like sharing, but I don't post every day."),
  u7l4: g('Past Simple: negatives and questions', "didn't + глагол, Did...?", "It didn't work. Did you restart it?"),
  u7l5: g('Present Passive', 'пассив: is / are + V3', 'Your password is saved. The data is stored online.'),
  u7l6: g('will / might for predictions', 'прогнозы: точно / возможно', 'Robots will do many jobs. AI might change schools.'),

  // Travel
  u8l1: g("need to / don't need to", 'нужно / не нужно', "You need to get a visa. You don't need to change money."),
  u8l2: g('Prepositions of time: at / on / in', 'время: at 6, on Monday, in May', 'The flight leaves at 6 on Monday.'),
  u8l3: g('Could you...? / Would you mind + -ing?', 'очень вежливые просьбы', 'Could you call a taxi? Would you mind opening the window?'),
  u8l4: g('Present Perfect vs Past Simple', 'опыт vs конкретное время', "Have you been to Paris? — Yes, I went there in 2022."),
  u8l5: g('so / such', 'такой / так', 'The view was so amazing. It was such a nice trip.'),
  u8l6: g("had to / couldn't", 'пришлось / не смог (прошлое)', "I had to call the embassy. I couldn't find my passport."),

  // Hobbies & Culture
  u9l1: g('interested in / good at + -ing', 'прилагательное + предлог', "I'm interested in painting. I'm not good at singing."),
  u9l2: g('Relative clauses: who / which / that', 'который', 'An artist who paints. A museum which is free.'),
  u9l3: g('Past Passive', 'пассив в прошлом: was / were + V3', 'The film was made in 2010. It was based on a book.'),
  u9l4: g('as ... as / not as ... as', 'такой же как / не такой как', 'Tennis is not as popular as football.'),
  u9l5: g("Let's / How about + -ing / Would you like to", 'предложения и приглашения', "How about meeting on Saturday? Would you like to come?"),
  u9l6: g('Present Perfect Continuous', 'делаю с какого-то времени до сих пор', "I've been listening to this album all week."),

  // Plans & Opinions
  u10l1: g('Future forms review', 'going to / Present Continuous / will', "I'm going to travel. I'm meeting Anna on Friday. I'll call you."),
  u10l2: g("I think / I don't think + agree / disagree", 'выражение мнения', "I don't think it's a good idea. I agree with you."),
  u10l3: g('Comparatives & superlatives review', 'повторение сравнений', 'My city is bigger than yours, but yours is the most beautiful.'),
  u10l4: g('Second Conditional', 'если бы (нереальное)', 'If I had more time, I would learn to play the guitar.'),
  u10l5: g('will probably / might / definitely', 'насколько вероятно', "I'll probably move. I might change my job. I'll definitely travel."),
  u10l6: g('Present Perfect review', 'что я уже сделал(а)', "I've learned a lot. I've improved my speaking."),
}

export function getGrammar(lessonId) {
  return GRAMMAR[lessonId] || null
}
