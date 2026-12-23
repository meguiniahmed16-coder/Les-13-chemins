import {labels as marcheLabels,paths as marchePaths,published as marchePublished,asset as marcheAsset} from './marche-content.mjs';
export const known=[
  {path:marchePaths.fr.article,cat:'writing',static:true,languages:Object.fromEntries(Object.keys(marcheLabels).map(lang=>[lang,{path:marchePaths[lang].article,title:marcheLabels[lang].title,desc:marcheLabels[lang].desc,date:marchePublished,image:'https://tectonique-des-ames.com'+marcheAsset+'miniature.webp',alt:marcheLabels[lang].photo}]))},
  {
    "path": "/blog/billets/au-milieu-du-gue/",
    "cat": "writing",
    "static": true,
    "languages": {
      "fr": {
        "path": "/blog/billets/au-milieu-du-gue/",
        "title": "Au milieu du gué : réécrire La tectonique des âmes entre mémoire et fatigue",
        "desc": "Ahmed Marie raconte la réécriture de La tectonique des âmes : réveiller les souvenirs, tenir malgré la fatigue et poursuivre au milieu du gué.",
        "date": "2026-12-19",
        "image": "https://tectonique-des-ames.com/assets/blog/au-milieu-du-gue/au-milieu-du-gue-atelier-partage.jpg",
        "alt": "Le manuscrit de La tectonique des âmes ouvert sur l’établi d’Ahmed Marie, devant des bagues en bois et un pot de pousses vertes."
      },
      "en": {
        "path": "/en/blog/billets/au-milieu-du-gue/",
        "title": "Midstream: rewriting The Tectonics of Souls between memory and fatigue",
        "desc": "Ahmed Marie on rewriting The Tectonics of Souls: going back into his memories, working through fatigue, and carrying on midstream.",
        "date": "2026-12-19",
        "image": "https://tectonique-des-ames.com/assets/blog/au-milieu-du-gue/au-milieu-du-gue-atelier-partage.jpg",
        "alt": "The manuscript open on Ahmed Marie’s workbench beside wooden rings and a pot of green shoots."
      },
      "es": {
        "path": "/es/blog/billets/au-milieu-du-gue/",
        "title": "A mitad del vado: reescribir La tectónica de las almas entre la memoria y el cansancio",
        "desc": "Ahmed Marie cuenta cómo reescribe La tectónica de las almas: volver a los recuerdos, resistir el cansancio y seguir a mitad del vado.",
        "date": "2026-12-19",
        "image": "https://tectonique-des-ames.com/assets/blog/au-milieu-du-gue/au-milieu-du-gue-atelier-partage.jpg",
        "alt": "El manuscrito abierto en el banco de trabajo de Ahmed Marie, junto a unas sortijas de madera y una maceta con brotes verdes."
      }
    }
  },
  {
    "path": "/blog/billets/la-confiance-compostelle-marcher-sans-reserver/",
    "cat": "camino",
    "static": true,
    "languages": {
      "fr": {
        "path": "/blog/billets/la-confiance-compostelle-marcher-sans-reserver/",
        "title": "La confiance sur le chemin de Compostelle : oser marcher sans réserver",
        "desc": "Conseil n° 2 du Guide du pèlerin vagabond : pourquoi sortir de la course aux lits et faire confiance au chemin de Compostelle transforme votre marche.",
        "date": "2026-12-23",
        "image": "https://tectonique-des-ames.com/assets/blog/la-confiance/ahmed-marie-soleil-horizon-compostelle.webp",
        "alt": "Un portrait en contre-jour, le soleil à l’horizon derrière des collines et la brume dans la vallée."
      },
      "en": {
        "path": "/en/blog/trust-camino-de-santiago-walking-without-booking/",
        "title": "Trust on the Camino de Santiago: Dare to Walk Without Booking",
        "desc": "Tip #2 from the Pilgrim's Guide: how letting go of the bed race and walking without reservations transforms your journey on the Camino.",
        "date": "2026-12-23",
        "image": "https://tectonique-des-ames.com/assets/blog/la-confiance/ahmed-marie-soleil-horizon-compostelle.webp",
        "alt": "A backlit portrait with the sun on the horizon beyond the hills and mist in the valley."
      },
      "es": {
        "path": "/es/blog/la-confianza-camino-de-santiago-sin-reservar/",
        "title": "La confianza en el Camino de Santiago: atreverse a caminar sin reservar",
        "desc": "Consejo n.º 2 de la Guía del peregrino vagabundo: cómo salir de la carrera por las camas y confiar en el Camino transforma tu experiencia.",
        "date": "2026-12-23",
        "image": "https://tectonique-des-ames.com/assets/blog/la-confiance/ahmed-marie-soleil-horizon-compostelle.webp",
        "alt": "Un retrato a contraluz, con el sol en el horizonte tras las colinas y la niebla en el valle."
      }
    }
  },
  {
    "path": "/blog/billets/sarajevo-jeu-narratif/",
    "cat": "games",
    "static": false,
    "languages": {
      "fr": {
        "path": "/blog/billets/sarajevo-jeu-narratif/",
        "title": "De Sarajevo au jeu narratif : comment raconter un lieu sans le figer",
        "desc": "Du récit de soldat au jeu narratif, Ahmed Marie revient sur une rue de Sarajevo. Lisez le témoignage, regardez le film et traversez la rue.",
        "date": "2026-12-11",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/a374852b-a789-4526-a403-c051aefe9a22.webp",
        "alt": "Des enfants coiffés de casques bleus et vêtus d’uniformes trop grands, assis face à face dans un véhicule."
      },
      "en": {
        "path": "/en/blog/billets/sarajevo-jeu-narratif/",
        "title": "From Sarajevo to a narrative game: how to tell the story of a place without freezing it in time",
        "desc": "Read Ahmed Marie’s account of Bosnia, watch the Sarajevo film and explore how a soldier’s memory becomes a narrative game.",
        "date": "2026-12-11",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/a374852b-a789-4526-a403-c051aefe9a22.webp",
        "alt": "Children wearing blue helmets and oversized uniforms, sitting face to face in a vehicle."
      },
      "es": {
        "path": "/es/blog/billets/sarajevo-jeu-narratif/",
        "title": "De Sarajevo al juego narrativo: cómo contar un lugar sin congelarlo en el tiempo",
        "desc": "Ahmed Marie recuerda la guerra en Bosnia. Lee el relato, mira la película y cruza una calle de Sarajevo en un juego de literatura digital interactiva.",
        "date": "2026-12-11",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/a374852b-a789-4526-a403-c051aefe9a22.webp",
        "alt": "Niños con cascos azules y uniformes de gran tamaño, sentado cara a cara en un vehículo."
      }
    }
  },
  {
    "path": "/blog/billets/le-salon-en-3d/",
    "cat": "games",
    "static": false,
    "languages": {
      "fr": {
        "path": "/blog/billets/le-salon-en-3d/",
        "title": "Le Salon en 3D : donner un lieu aux personnages",
        "desc": "Dans le Salon en 3D de La Tectonique des âmes, les 400 personnages du récit ont leur atelier de continuité. Explorez la maison, le jardin et le mode ange.",
        "date": "2026-12-11",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/8c574e16-942b-45d7-b282-1bcc8c4f9fa0.webp",
        "alt": "Un personnage assis dans un fauteuil du Salon en 3D, près de la table."
      },
      "en": {
        "path": "/en/blog/billets/le-salon-en-3d/",
        "title": "The 3D Salon: a place for the characters",
        "desc": "In the 3D Salon of The Tectonics of Souls, the 400 characters of the story have their continuity workshop. Explore the house, the garden and the angel fashion.",
        "date": "2026-12-11",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/8c574e16-942b-45d7-b282-1bcc8c4f9fa0.webp",
        "alt": "A character sitting in a 3D lounge chair, near the table."
      },
      "es": {
        "path": "/es/blog/billets/le-salon-en-3d/",
        "title": "El Salón 3D: dar un lugar a los personajes",
        "desc": "En el Salón 3D de The Tectonics of Souls, los 400 personajes de la historia tienen su taller de continuidad. Explore la casa, el jardín y la moda ángel.",
        "date": "2026-12-11",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/8c574e16-942b-45d7-b282-1bcc8c4f9fa0.webp",
        "alt": "Un personaje sentado en una silla de salón 3D, cerca de la mesa."
      }
    }
  },
  {
    "path": "/blog/billets/lenteur-chemin-de-compostelle/",
    "cat": "camino",
    "static": false,
    "languages": {
      "fr": {
        "path": "/blog/billets/lenteur-chemin-de-compostelle/",
        "title": "La lenteur sur le chemin de Compostelle",
        "desc": "Sur le chemin de Compostelle, Ahmed Marie raconte ce que la lenteur change : écouter son corps, laisser partir le groupe et faire place aux rencontres.",
        "date": "2026-12-10",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/9b08445d-8715-456b-8258-350fb331bfc7.webp",
        "alt": "Au lever du jour, des nappes de brume couvrent les collines derrière des maisons aux toits rouges."
      },
      "en": {
        "path": "/en/blog/billets/lenteur-chemin-de-compostelle/",
        "title": "Taking it slowly on the Camino de Santiago",
        "desc": "On the way to Compostela, Ahmed Marie tells what slowness changes: listen to his body, let the group go and make room for meetings.",
        "date": "2026-12-10",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/9b08445d-8715-456b-8258-350fb331bfc7.webp",
        "alt": "At dawn, mist covers the hills behind red-roofed houses."
      },
      "es": {
        "path": "/es/blog/billets/lenteur-chemin-de-compostelle/",
        "title": "La lentitud en el Camino de Santiago",
        "desc": "En el camino a Compostela, Ahmed Marie cuenta lo que la lentitud cambia: escuche su cuerpo, deje ir al grupo y haga lugar para las reuniones.",
        "date": "2026-12-10",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/9b08445d-8715-456b-8258-350fb331bfc7.webp",
        "alt": "Al amanecer, la niebla cubre las colinas detrás de las casas de techo rojo."
      }
    }
  },
  {
    "path": "/blog/billets/pourquoi-recit-de-vie-fiction-interactive/",
    "cat": "games",
    "static": false,
    "languages": {
      "fr": {
        "path": "/blog/billets/pourquoi-recit-de-vie-fiction-interactive/",
        "title": "Pourquoi j’ai transformé un récit de vie en fiction interactive",
        "desc": "Un départ du lycée devenu jeu vidéo fait ressurgir le souvenir d’un autre départ. Ahmed Marie raconte comment le jeu et les cartes prolongent son récit.",
        "date": "2026-12-10",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/4b01069f-862b-4405-a79e-1dfac027bb7c.webp",
        "alt": "Dans le jeu Don’t Stop Me Now, le narrateur et ses deux poursuivants devant le lycée, avec l’encadré « Le baladeur, bien sûr. »"
      },
      "en": {
        "path": "/en/blog/billets/pourquoi-recit-de-vie-fiction-interactive/",
        "title": "Why I turned a life story into interactive fiction",
        "desc": "A departure from the school became a video game makes the memory of another departure come up again. Ahmed Marie tells how the game and the cards extend his story.",
        "date": "2026-12-10",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/4b01069f-862b-4405-a79e-1dfac027bb7c.webp",
        "alt": "In the game Don的t Stop Me Now, the narrator and his two pursuers in front of the high school, with box \"The Walker, of course.\""
      },
      "es": {
        "path": "/es/blog/billets/pourquoi-recit-de-vie-fiction-interactive/",
        "title": "Por qué convertí una historia de vida en ficción interactiva",
        "desc": "Una salida de la escuela se convirtió en un videojuego hace que la memoria de otra salida aparezca de nuevo. Ahmed Marie cuenta cómo el juego y las cartas extienden su historia.",
        "date": "2026-12-10",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/4b01069f-862b-4405-a79e-1dfac027bb7c.webp",
        "alt": "En el juego no me detengas ahora, el narrador y sus dos perseguidores delante de la escuela secundaria, con la caja \"El Walker, por supuesto\"."
      }
    }
  },
  {
    "path": "/blog/billets/premier-double/",
    "cat": "digital",
    "static": false,
    "languages": {
      "fr": {
        "path": "/blog/billets/premier-double/",
        "title": "Je construit un double : Ahmed Numérique.",
        "desc": "Apparemment, j’ai beaucoup de temps à perdre. Après avoir écrit un livre, fabriqué un atlas, peuplé des jeux de personnages qui ont déjà suffisamment de…",
        "date": "2026-11-15",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/05f8caae-ac51-4de1-b07f-63fef31e1362.webp",
        "alt": ""
      },
      "en": {
        "path": "/en/blog/billets/premier-double/",
        "title": "I’m creating a digital double: Ahmed Numérique",
        "desc": "Apparently, I have a lot of time to waste. After writing a book, making an atlas, populated by character games that already have enough to...",
        "date": "2026-11-15",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/05f8caae-ac51-4de1-b07f-63fef31e1362.webp",
        "alt": ""
      },
      "es": {
        "path": "/es/blog/billets/premier-double/",
        "title": "Estoy creando un doble digital: Ahmed Numérique",
        "desc": "Al parecer, tengo mucho tiempo para perder. Después de escribir un libro, haciendo un atlas, poblada por juegos de personajes que ya tienen suficiente para...",
        "date": "2026-11-15",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/05f8caae-ac51-4de1-b07f-63fef31e1362.webp",
        "alt": ""
      }
    }
  },
  {
    "path": "/blog/podcast/un-double-numerique/",
    "cat": "podcast",
    "static": true,
    "languages": {
      "fr": {
        "path": "/blog/podcast/un-double-numerique/",
        "title": "J’ai essayé de me fabriquer un double",
        "desc": "On nous annonce que l’intelligence artificielle va nous remplacer. J’ai voulu essayer à ma façon : en lui donnant des centaines de pages de mon manuscrit et de mes souvenirs pour fabriquer mon double numérique. Ce que j’ai obtenu m’a surtout fait rire, puis m’a ramené à une question d’auteur : qu’est-ce qu’on peut déléguer, et qu’est-ce qu’on tient à faire soi-même ?",
        "date": "2026-12-17",
        "image": "https://tectonique-des-ames.com/assets/podcast/les-voix-du-chemin.jpg",
        "alt": "La Voix des chemins, épisode 2 : J’ai essayé de me fabriquer un double"
      }
    }
  },
  {
    "path": "/blog/podcast/les-marmousets/",
    "cat": "podcast",
    "static": true,
    "languages": {
      "fr": {
        "path": "/blog/podcast/les-marmousets/",
        "title": "Les Marmousets",
        "desc": "Ferney-Voltaire, 1984. Un cheval blanc, un souvenir de séparation et ce qu’on raconte aux enfants. Écoutez le premier épisode du podcast d’Ahmed Marie.",
        "date": "2026-12-15",
        "image": "https://tectonique-des-ames.com/assets/podcast/les-marmousets-partage.jpg",
        "alt": "La Voix des chemins, épisode 1 : Les Marmousets"
      },
      "en": {
        "path": "/en/blog/podcast/les-marmousets/",
        "title": "Les Marmousets",
        "desc": "Ferney-Voltaire, 1984. A white horse, a memory of separation and what is told to the children. Listen to the first episode of the podcast of Ahmed Marie.",
        "date": "2026-12-15",
        "image": "https://tectonique-des-ames.com/assets/podcast/les-marmousets-partage.jpg",
        "alt": "Voices of the Way, episode 1: The Marmousets"
      },
      "es": {
        "path": "/es/blog/podcast/les-marmousets/",
        "title": "Les Marmousets · Voces del Camino",
        "desc": "Ferney-Voltaire, 1984. Un caballo blanco, un recuerdo de separación y lo que se le dice a los niños. Escucha el primer episodio del podcast de Ahmed Marie.",
        "date": "2026-12-15",
        "image": "https://tectonique-des-ames.com/assets/podcast/les-marmousets-partage.jpg",
        "alt": "Voces del Camino, episodio 1: Los Marmonos"
      }
    }
  },
  {
    "path": "/blog/billets/creer-son-double-numerique-ia-ecriture/",
    "cat": "digital",
    "static": false,
    "languages": {
      "fr": {
        "path": "/blog/billets/creer-son-double-numerique-ia-ecriture/",
        "title": "Créer son double numérique avec l’IA : ce que ça change quand on écrit",
        "desc": "J’ai créé mon double numérique avec une IA en la nourrissant des cinq cents pages de mon manuscrit. En lui parlant, en la corrigeant, j’ai découvert une nouvelle façon de relire ce que j’écris.",
        "date": "2026-12-09",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/f0201ab0-e6e0-4673-8f01-953a9d19a620.webp",
        "alt": "Ahmed numérique, vêtu de blanc, devant un crucifix accroché au mur de son salon."
      },
      "en": {
        "path": "/en/blog/billets/creer-son-double-numerique-ia-ecriture/",
        "title": "Creating a digital double with AI: what it changes about writing",
        "desc": "I created my digital double with an AI by nourishing it from the five hundred pages of my manuscript. Speaking to him, correcting it, I discovered a new way of rereading what I am writing.",
        "date": "2026-12-09",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/f0201ab0-e6e0-4673-8f01-953a9d19a620.webp",
        "alt": "Ahmed digital, dressed in white, in front of a crucifix hanging on the wall of his living room."
      },
      "es": {
        "path": "/es/blog/billets/creer-son-double-numerique-ia-ecriture/",
        "title": "Crear un doble digital con IA: otra manera de escribir",
        "desc": "Creé mi doble digital con una IA al nutrirlo de las quinientas páginas de mi manuscrito. Hablando con él, corrigiéndolo, descubrí una nueva manera de releer lo que estoy escribiendo.",
        "date": "2026-12-09",
        "image": "https://ahmed-marie-double.meguiniahmed16.workers.dev/media/f0201ab0-e6e0-4673-8f01-953a9d19a620.webp",
        "alt": "Ahmed Numérique, vestido de blanco, frente a un crucifijo colgando en la pared de su salón."
      }
    }
  },
  {
    "path": "/blog/ou-demarre-le-voyage/",
    "cat": "writing",
    "static": false,
    "languages": {
      "fr": {
        "path": "/blog/ou-demarre-le-voyage/",
        "title": "Où démarre le voyage ?",
        "desc": "Ahmed Marie revient sur le point de départ de La tectonique des âmes : des notes prises en marchant, devenues un livre.",
        "date": "",
        "image": "https://tectonique-des-ames.com/assets/blog/ou-demarre-le-voyage-facebook.jpg",
        "alt": "Un marcheur devant un sentier qui tourne dans la brume."
      },
      "en": {
        "path": "/en/blog/ou-demarre-le-voyage/",
        "title": "Where does the journey begin?",
        "desc": "Ahmed Marie returns to the starting point of La tectonique des soins: notes taken while walking, become a book.",
        "date": "",
        "image": "https://tectonique-des-ames.com/assets/blog/ou-demarre-le-voyage-facebook.jpg",
        "alt": "A walker in front of a path that turns in the mist."
      },
      "es": {
        "path": "/es/blog/ou-demarre-le-voyage/",
        "title": "¿Dónde empieza el viaje?",
        "desc": "Ahmed Marie vuelve al punto de partida de La tectonique des soins: notas tomadas mientras camina, se convierten en un libro.",
        "date": "",
        "image": "https://tectonique-des-ames.com/assets/blog/ou-demarre-le-voyage-facebook.jpg",
        "alt": "Un caminante delante de un camino que gira en la niebla."
      }
    }
  }
];
