// Modelo oficial de presupuesto/coste del ICAA (largo/cortometraje, convocatoria 2026): 12 capítulos,
// subcapítulos y cuentas. Copia de docs/icaa/modelo-icaa-2025.json (lo mantiene el chat central);
// si el Ministerio publica uno nuevo, se vuelve a copiar. No se lee de docs/ al funcionar.

export const ICAA_MODEL = {
 "source": "ICAA · Presupuesto/coste de la película largo/cortometraje (presupuesto-coste-2025.zip, convocatoria 2026)",
 "chapters": [
  {
   "code": "01",
   "name": "Guión y música",
   "subchapters": [
    {
     "code": "01.01",
     "name": "Guión",
     "accounts": [
      {
       "code": "01.01.01",
       "name": "Derechos de autor"
      },
      {
       "code": "01.01.02",
       "name": "Argumento original"
      },
      {
       "code": "01.01.03",
       "name": "Guión"
      },
      {
       "code": "01.01.04",
       "name": "Diálogos Adicionales"
      },
      {
       "code": "01.01.05",
       "name": "Traducciones"
      }
     ]
    },
    {
     "code": "01.02",
     "name": "Música",
     "accounts": [
      {
       "code": "01.02.01",
       "name": "Derechos autor músicas"
      },
      {
       "code": "01.02.02",
       "name": "Derechos autores canciones"
      },
      {
       "code": "01.02.03",
       "name": "Compositor música de fondo"
      },
      {
       "code": "01.02.04",
       "name": "Arreglista"
      },
      {
       "code": "01.02.05",
       "name": "Director orquesta"
      },
      {
       "code": "01.02.06",
       "name": "Profesores grabación canciones"
      },
      {
       "code": "01.02.07",
       "name": "Idem música de fondo"
      },
      {
       "code": "01.02.08",
       "name": "Cantantes"
      },
      {
       "code": "01.02.09",
       "name": "Coros"
      },
      {
       "code": "01.02.10",
       "name": "Copisteria musical"
      }
     ]
    }
   ]
  },
  {
   "code": "02",
   "name": "Personal artístico",
   "subchapters": [
    {
     "code": "02.01",
     "name": "Protagonistas",
     "accounts": [
      {
       "code": "02.01.01",
       "name": ""
      },
      {
       "code": "02.01.02",
       "name": ""
      },
      {
       "code": "02.01.03",
       "name": ""
      },
      {
       "code": "02.01.04",
       "name": ""
      },
      {
       "code": "02.01.05",
       "name": ""
      },
      {
       "code": "02.01.06",
       "name": ""
      }
     ]
    },
    {
     "code": "02.02",
     "name": "Principales",
     "accounts": [
      {
       "code": "02.02.01",
       "name": ""
      },
      {
       "code": "02.02.02",
       "name": ""
      },
      {
       "code": "02.02.03",
       "name": ""
      },
      {
       "code": "02.02.04",
       "name": ""
      },
      {
       "code": "02.02.05",
       "name": ""
      },
      {
       "code": "02.02.06",
       "name": ""
      },
      {
       "code": "02.02.07",
       "name": ""
      },
      {
       "code": "02.02.08",
       "name": ""
      }
     ]
    },
    {
     "code": "02.03",
     "name": "Secundarios",
     "accounts": [
      {
       "code": "02.03.01",
       "name": ""
      },
      {
       "code": "02.03.02",
       "name": ""
      },
      {
       "code": "02.03.03",
       "name": ""
      },
      {
       "code": "02.03.04",
       "name": ""
      },
      {
       "code": "02.03.05",
       "name": ""
      },
      {
       "code": "02.03.06",
       "name": ""
      },
      {
       "code": "02.03.07",
       "name": ""
      },
      {
       "code": "02.03.08",
       "name": ""
      },
      {
       "code": "02.03.09",
       "name": ""
      },
      {
       "code": "02.03.10",
       "name": ""
      }
     ]
    },
    {
     "code": "02.04",
     "name": "Pequeñas partes",
     "accounts": [
      {
       "code": "02.04.01",
       "name": ""
      }
     ]
    },
    {
     "code": "02.05",
     "name": "Figuración",
     "accounts": [
      {
       "code": "02.05.01",
       "name": "Agrupaciones"
      },
      {
       "code": "02.05.02",
       "name": "Local en"
      },
      {
       "code": "02.05.03",
       "name": "Local en"
      },
      {
       "code": "02.05.04",
       "name": "Local en"
      },
      {
       "code": "02.05.05",
       "name": "Dobles de luces"
      }
     ]
    },
    {
     "code": "02.06",
     "name": "Especialistas",
     "accounts": [
      {
       "code": "02.06.01",
       "name": "Dobles de acción"
      },
      {
       "code": "02.06.02",
       "name": "Maestro de armas D"
      },
      {
       "code": "02.06.03",
       "name": "Especialistas"
      },
      {
       "code": "02.06.04",
       "name": "Caballistas"
      }
     ]
    },
    {
     "code": "02.07",
     "name": "Ballet y Orquestas",
     "accounts": [
      {
       "code": "02.07.01",
       "name": "Coreógrafo"
      },
      {
       "code": "02.07.02",
       "name": "Bailarines"
      },
      {
       "code": "02.07.03",
       "name": "Cuerpo de baile"
      },
      {
       "code": "02.07.04",
       "name": "Orquestas"
      }
     ]
    },
    {
     "code": "02.08",
     "name": "Doblaje",
     "accounts": [
      {
       "code": "02.08.01",
       "name": "Director de doblaje"
      },
      {
       "code": "02.08.02",
       "name": "Doblador para"
      },
      {
       "code": "02.08.03",
       "name": "Doblador para"
      },
      {
       "code": "02.08.04",
       "name": "Doblador para"
      },
      {
       "code": "02.08.05",
       "name": "Doblador para"
      },
      {
       "code": "02.08.06",
       "name": ""
      }
     ]
    }
   ]
  },
  {
   "code": "03",
   "name": "Equipo técnico",
   "subchapters": [
    {
     "code": "03.01",
     "name": "Dirección",
     "accounts": [
      {
       "code": "03.01.01",
       "name": "Director"
      },
      {
       "code": "03.01.02",
       "name": "Primer ayudante direc"
      },
      {
       "code": "03.01.03",
       "name": "Secretario de rodaje"
      },
      {
       "code": "03.01.04",
       "name": "Auxiliar de dirección"
      },
      {
       "code": "03.01.05",
       "name": "Director de reparto"
      },
      {
       "code": "03.01.06",
       "name": ""
      }
     ]
    },
    {
     "code": "03.02",
     "name": "Producción",
     "accounts": [
      {
       "code": "03.02.01",
       "name": "Productor ejecutivo"
      },
      {
       "code": "03.02.02",
       "name": "Director producción"
      },
      {
       "code": "03.02.03",
       "name": "Jefe producción"
      },
      {
       "code": "03.02.04",
       "name": "Primer ayudante prod"
      },
      {
       "code": "03.02.05",
       "name": "Regidor"
      },
      {
       "code": "03.02.06",
       "name": "Auxiliar producción"
      },
      {
       "code": "03.02.07",
       "name": "Cajero-pagador"
      },
      {
       "code": "03.02.08",
       "name": "Secretaria producción."
      }
     ]
    },
    {
     "code": "03.03",
     "name": "Fotografia",
     "accounts": [
      {
       "code": "03.03.01",
       "name": "Director de fotografía."
      },
      {
       "code": "03.03.02",
       "name": "Segundo operador."
      },
      {
       "code": "03.03.03",
       "name": "Ayudante ( foquista )"
      },
      {
       "code": "03.03.04",
       "name": "Auxiliar de cámara."
      },
      {
       "code": "03.03.05",
       "name": "Fotógrafo de escenas"
      }
     ]
    },
    {
     "code": "03.04",
     "name": "Decoración",
     "accounts": [
      {
       "code": "03.04.01",
       "name": "Decorador"
      },
      {
       "code": "03.04.02",
       "name": "Ayudante decoración."
      },
      {
       "code": "03.04.03",
       "name": "Ambientador"
      },
      {
       "code": "03.04.04",
       "name": "Atrecista"
      },
      {
       "code": "03.04.05",
       "name": "Tapicero"
      },
      {
       "code": "03.04.06",
       "name": "Constructor Jefe."
      },
      {
       "code": "03.04.07",
       "name": "Pintor"
      },
      {
       "code": "03.04.08",
       "name": "Pintor"
      },
      {
       "code": "03.04.09",
       "name": "Carpintero"
      },
      {
       "code": "03.04.10",
       "name": "Carpintero"
      }
     ]
    },
    {
     "code": "03.05",
     "name": "Sastreria",
     "accounts": [
      {
       "code": "03.05.01",
       "name": "Figurinista."
      },
      {
       "code": "03.05.02",
       "name": "Jefe Sastreria."
      },
      {
       "code": "03.05.03",
       "name": "Sastra"
      }
     ]
    },
    {
     "code": "03.06",
     "name": "Maquillaje",
     "accounts": [
      {
       "code": "03.06.01",
       "name": "Maquillador"
      },
      {
       "code": "03.06.02",
       "name": "Ayudante"
      },
      {
       "code": "03.06.03",
       "name": "Auxiliar"
      }
     ]
    },
    {
     "code": "03.07",
     "name": "Peluquería",
     "accounts": [
      {
       "code": "03.07.01",
       "name": "Peluquero"
      },
      {
       "code": "03.07.02",
       "name": "Ayudante"
      },
      {
       "code": "03.07.03",
       "name": "Auxiliar"
      }
     ]
    },
    {
     "code": "03.08",
     "name": "Efectos especiales y Efectos sonoros",
     "accounts": [
      {
       "code": "03.08.01",
       "name": "Jefe Efect. Especiales"
      },
      {
       "code": "03.08.02",
       "name": "Ayudante"
      },
      {
       "code": "03.08.03",
       "name": "Armero"
      },
      {
       "code": "03.08.04",
       "name": "Jefe efectos sonoros"
      },
      {
       "code": "03.08.05",
       "name": "Ambientes"
      },
      {
       "code": "03.08.06",
       "name": "Efectos sala"
      }
     ]
    },
    {
     "code": "03.09",
     "name": "Sonido",
     "accounts": [
      {
       "code": "03.09.01",
       "name": "Jefe"
      },
      {
       "code": "03.09.02",
       "name": "Ayudante"
      }
     ]
    },
    {
     "code": "03.10",
     "name": "Montaje",
     "accounts": [
      {
       "code": "03.10.01",
       "name": "Montador"
      },
      {
       "code": "03.10.02",
       "name": "Ayudante"
      },
      {
       "code": "03.10.03",
       "name": "Auxiliar"
      }
     ]
    },
    {
     "code": "03.11",
     "name": "Electricistas y maquinistas",
     "accounts": [
      {
       "code": "03.11.01",
       "name": "Jefe Electricistas"
      },
      {
       "code": "03.11.02",
       "name": "Electricistas."
      },
      {
       "code": "03.11.03",
       "name": "Maquinistas"
      }
     ]
    },
    {
     "code": "03.12",
     "name": "Personal complementario",
     "accounts": [
      {
       "code": "03.12.01",
       "name": "Asistencia sanitaria"
      },
      {
       "code": "03.12.02",
       "name": "Guardas"
      },
      {
       "code": "03.12.03",
       "name": "Peones"
      }
     ]
    },
    {
     "code": "03.13",
     "name": "Segunda Unidad",
     "accounts": [
      {
       "code": "03.13.01",
       "name": "Director"
      },
      {
       "code": "03.13.02",
       "name": "Jefe producción"
      },
      {
       "code": "03.13.03",
       "name": "Primer operador"
      },
      {
       "code": "03.13.04",
       "name": "Segundo Operador"
      },
      {
       "code": "03.13.05",
       "name": "Ayudante dirección"
      },
      {
       "code": "03.13.06",
       "name": "Ayudante producción"
      },
      {
       "code": "03.13.07",
       "name": "Ayudante cámara"
      }
     ]
    },
    {
     "code": "03.14",
     "name": "Equipo de sostenibilidad",
     "accounts": [
      {
       "code": "03.14.01",
       "name": "Director"
      },
      {
       "code": "03.14.02",
       "name": "Jefe"
      },
      {
       "code": "03.14.03",
       "name": "Asistente"
      }
     ]
    }
   ]
  },
  {
   "code": "04",
   "name": "Escenografía",
   "subchapters": [
    {
     "code": "04.01",
     "name": "Decorados y escenarios",
     "accounts": [
      {
       "code": "04.01.01",
       "name": "Construcción y montaje de decorados en plató"
      },
      {
       "code": "04.01.02",
       "name": "Derribo decorados"
      },
      {
       "code": "04.01.03",
       "name": "Construcción en exteriores"
      },
      {
       "code": "04.01.04",
       "name": "Construcción en interiores naturales"
      },
      {
       "code": "04.01.05",
       "name": "Maquetas"
      },
      {
       "code": "04.01.06",
       "name": "Forillos"
      },
      {
       "code": "04.01.07",
       "name": "Alquiler decorados"
      },
      {
       "code": "04.01.08",
       "name": "Alquiler de interiores naturales"
      }
     ]
    },
    {
     "code": "04.02",
     "name": "Ambientación",
     "accounts": [
      {
       "code": "04.02.01",
       "name": "Mobiliario alquilado"
      },
      {
       "code": "04.02.02",
       "name": "Atrezzo alquilado"
      },
      {
       "code": "04.02.03",
       "name": "Mobiliario adquirido"
      },
      {
       "code": "04.02.04",
       "name": "Atrezzo adquirido"
      },
      {
       "code": "04.02.05",
       "name": "Jardinería"
      },
      {
       "code": "04.02.06",
       "name": "Armería"
      },
      {
       "code": "04.02.07",
       "name": "Vehículos en escena"
      },
      {
       "code": "04.02.08",
       "name": "Comidas en escena"
      },
      {
       "code": "04.02.09",
       "name": "Material efectos especiales"
      }
     ]
    },
    {
     "code": "04.03",
     "name": "Vestuario",
     "accounts": [
      {
       "code": "04.03.01",
       "name": "Vestuario alquilado"
      },
      {
       "code": "04.03.02",
       "name": "Vestuario adquirido"
      },
      {
       "code": "04.03.03",
       "name": "Zapatería"
      },
      {
       "code": "04.03.04",
       "name": "Complementos"
      },
      {
       "code": "04.03.05",
       "name": ""
      },
      {
       "code": "04.03.06",
       "name": "Materiales sastreria"
      }
     ]
    },
    {
     "code": "04.04",
     "name": "Semovientes y carruajes",
     "accounts": [
      {
       "code": "04.04.01",
       "name": "Animales"
      },
      {
       "code": "04.04.02",
       "name": ""
      },
      {
       "code": "04.04.03",
       "name": "Cuadras y piensos"
      },
      {
       "code": "04.04.04",
       "name": ""
      },
      {
       "code": "04.04.05",
       "name": ""
      },
      {
       "code": "04.04.06",
       "name": "Carruajes"
      }
     ]
    },
    {
     "code": "04.05",
     "name": "Varios",
     "accounts": [
      {
       "code": "04.05.01",
       "name": "Material peluquería"
      },
      {
       "code": "04.05.02",
       "name": "Material maquillaje"
      },
      {
       "code": "04.05.03",
       "name": ""
      }
     ]
    }
   ]
  },
  {
   "code": "05",
   "name": "Estudios rodaje/sonorización y varios producción",
   "subchapters": [
    {
     "code": "05.01",
     "name": "Estudios de rodaje",
     "accounts": [
      {
       "code": "05.01.01",
       "name": "Alquiler de platós"
      },
      {
       "code": "05.01.02",
       "name": "Rodaje en exteriores estudio"
      },
      {
       "code": "05.01.03",
       "name": "Fluido eléctrico del estudio"
      },
      {
       "code": "05.01.04",
       "name": ""
      },
      {
       "code": "05.01.05",
       "name": "Instalaciones complementarias"
      },
      {
       "code": "05.01.06",
       "name": ""
      }
     ]
    },
    {
     "code": "05.02",
     "name": "Montaje y sonorización",
     "accounts": [
      {
       "code": "05.02.01",
       "name": "Sala de montaje"
      },
      {
       "code": "05.02.02",
       "name": "Sala de proyección"
      },
      {
       "code": "05.02.03",
       "name": "Sala de doblaje"
      },
      {
       "code": "05.02.04",
       "name": "Sala de efectos sonoros sala"
      },
      {
       "code": "05.02.05",
       "name": "Grabación mezclas"
      },
      {
       "code": "05.02.06",
       "name": "Grabación Sound-track"
      },
      {
       "code": "05.02.07",
       "name": "Transcripciónes magnéticas"
      },
      {
       "code": "05.02.08",
       "name": "Repicado a fotográfico"
      },
      {
       "code": "05.02.09",
       "name": "Sala grabación canciones"
      },
      {
       "code": "05.02.10",
       "name": "Sala grabación música fondo"
      },
      {
       "code": "05.02.11",
       "name": "Alquiler instrumentos musicales"
      },
      {
       "code": "05.02.12",
       "name": "Efectos sonoros archivo"
      },
      {
       "code": "05.02.13",
       "name": "Derechos discográficos música"
      },
      {
       "code": "05.02.14",
       "name": "Derechos discográficos canciones"
      },
      {
       "code": "05.02.15",
       "name": "Transcripciones a video para montaje"
      }
     ]
    },
    {
     "code": "05.03",
     "name": "Varios producción",
     "accounts": [
      {
       "code": "05.03.01",
       "name": "Copias de guión"
      },
      {
       "code": "05.03.02",
       "name": "Fotocopias en rodaje"
      },
      {
       "code": "05.03.03",
       "name": "Teléfono en fechas de rodaje"
      },
      {
       "code": "05.03.04",
       "name": "Alquiler camerinos exteriores"
      },
      {
       "code": "05.03.05",
       "name": "Alquiler de caravanas"
      },
      {
       "code": "05.03.06",
       "name": "Alquiler oficina exteriores"
      },
      {
       "code": "05.03.07",
       "name": "Almacenes varios"
      },
      {
       "code": "05.03.08",
       "name": "Garajes en fechas de rodaje"
      },
      {
       "code": "05.03.09",
       "name": ""
      },
      {
       "code": "05.03.10",
       "name": "Limpieza, etc. lugares de rodaje"
      },
      {
       "code": "05.03.11",
       "name": "Comunicaciones en rodaje"
      },
      {
       "code": "05.03.12",
       "name": "Consultoría sostenibilidad-informe o certificado"
      }
     ]
    }
   ]
  },
  {
   "code": "06",
   "name": "Maquinaria de rodaje y transportes",
   "subchapters": [
    {
     "code": "06.01",
     "name": "Maquinaria y elementos de rodaje",
     "accounts": [
      {
       "code": "06.01.01",
       "name": "Camara principal"
      },
      {
       "code": "06.01.02",
       "name": "Cámaras secundarias"
      },
      {
       "code": "06.01.03",
       "name": "Objetivos especiales y complementarios"
      },
      {
       "code": "06.01.04",
       "name": "Accesorios"
      },
      {
       "code": "06.01.05",
       "name": ""
      },
      {
       "code": "06.01.06",
       "name": ""
      },
      {
       "code": "06.01.07",
       "name": "Material iluminación alquilado"
      },
      {
       "code": "06.01.08",
       "name": "Material maquinistas alquilado"
      },
      {
       "code": "06.01.09",
       "name": "Material iluminación adquirido"
      },
      {
       "code": "06.01.10",
       "name": "Material maquinistas adquirido"
      },
      {
       "code": "06.01.11",
       "name": "Grúas"
      },
      {
       "code": "06.01.12",
       "name": "Otros materiales iluminación maquinistas"
      },
      {
       "code": "06.01.13",
       "name": "Cámara Car"
      },
      {
       "code": "06.01.14",
       "name": "Plataforma"
      },
      {
       "code": "06.01.15",
       "name": "Grupo electrogeno"
      },
      {
       "code": "06.01.16",
       "name": "Carburante grupo"
      },
      {
       "code": "06.01.17",
       "name": "Helicóptero, aviones, etc"
      },
      {
       "code": "06.01.18",
       "name": ""
      },
      {
       "code": "06.01.19",
       "name": ""
      },
      {
       "code": "06.01.20",
       "name": ""
      },
      {
       "code": "06.01.21",
       "name": "Equipo de sonido principal"
      },
      {
       "code": "06.01.22",
       "name": "Equipo sonido complementario"
      },
      {
       "code": "06.01.23",
       "name": "Fluido eléctrico (enganches)"
      }
     ]
    },
    {
     "code": "06.02",
     "name": "Transportes",
     "accounts": [
      {
       "code": "06.02.01",
       "name": "Coches de producción"
      },
      {
       "code": "06.02.02",
       "name": ""
      },
      {
       "code": "06.02.03",
       "name": ""
      },
      {
       "code": "06.02.04",
       "name": ""
      },
      {
       "code": "06.02.05",
       "name": ""
      },
      {
       "code": "06.02.06",
       "name": ""
      },
      {
       "code": "06.02.07",
       "name": "Alquiler coches sin conductor"
      },
      {
       "code": "06.02.08",
       "name": "Furgonetas de cámaras"
      },
      {
       "code": "06.02.09",
       "name": "Furgoneta de"
      },
      {
       "code": "06.02.10",
       "name": ""
      },
      {
       "code": "06.02.11",
       "name": "Camión de"
      },
      {
       "code": "06.02.12",
       "name": "Camión de"
      },
      {
       "code": "06.02.13",
       "name": "Camión de"
      },
      {
       "code": "06.02.14",
       "name": "Camión de"
      },
      {
       "code": "06.02.15",
       "name": "Autobuses"
      },
      {
       "code": "06.02.16",
       "name": "Taxis en fechas de rodaje"
      },
      {
       "code": "06.02.17",
       "name": "Facturaciones"
      },
      {
       "code": "06.02.18",
       "name": "Aduanas y fletes"
      },
      {
       "code": "06.02.19",
       "name": ""
      },
      {
       "code": "06.02.20",
       "name": ""
      },
      {
       "code": "06.02.21",
       "name": ""
      },
      {
       "code": "06.02.22",
       "name": ""
      }
     ]
    }
   ]
  },
  {
   "code": "07",
   "name": "Viajes, hoteles y comidas",
   "subchapters": [
    {
     "code": "07.01",
     "name": "Localizaciones",
     "accounts": [
      {
       "code": "07.01.01",
       "name": "Viaje a"
      },
      {
       "code": "07.01.02",
       "name": "Viaje a"
      },
      {
       "code": "07.01.03",
       "name": "Viaje a"
      },
      {
       "code": "07.01.04",
       "name": ""
      },
      {
       "code": "07.01.05",
       "name": "Gastos locomoción"
      }
     ]
    },
    {
     "code": "07.02",
     "name": "Viajes",
     "accounts": [
      {
       "code": "07.02.01",
       "name": ""
      },
      {
       "code": "07.02.02",
       "name": ""
      },
      {
       "code": "07.02.03",
       "name": ""
      },
      {
       "code": "07.02.04",
       "name": ""
      }
     ]
    },
    {
     "code": "07.03",
     "name": "Hoteles y comidas",
     "accounts": [
      {
       "code": "07.03.01",
       "name": "Facturación hotel"
      },
      {
       "code": "07.03.02",
       "name": ""
      },
      {
       "code": "07.03.03",
       "name": "Comidas en fechas de rodaje"
      },
      {
       "code": "07.03.04",
       "name": ""
      },
      {
       "code": "07.03.05",
       "name": ""
      }
     ]
    }
   ]
  },
  {
   "code": "08",
   "name": "Película virgen",
   "subchapters": [
    {
     "code": "08.01",
     "name": "Negativo",
     "accounts": [
      {
       "code": "08.01.01",
       "name": "Negativo de color ASA"
      },
      {
       "code": "08.01.02",
       "name": "Negativo de color ASA"
      },
      {
       "code": "08.01.03",
       "name": "Negativo de blanco y negro"
      },
      {
       "code": "08.01.04",
       "name": "Negativo de sonido"
      },
      {
       "code": "08.01.05",
       "name": "Internegativo"
      },
      {
       "code": "08.01.06",
       "name": "Duplicating"
      }
     ]
    },
    {
     "code": "08.02",
     "name": "Positivo",
     "accounts": [
      {
       "code": "08.02.01",
       "name": "Positivo imagen color"
      },
      {
       "code": "08.02.02",
       "name": "Positivo imagen B.y N"
      },
      {
       "code": "08.02.03",
       "name": "Positivo primera copia estándar"
      },
      {
       "code": "08.02.04",
       "name": "Positivo segunda copia estándar"
      },
      {
       "code": "08.02.05",
       "name": "Interpositivo"
      },
      {
       "code": "08.02.06",
       "name": "Lavender"
      }
     ]
    },
    {
     "code": "08.03",
     "name": "Magnético y varios",
     "accounts": [
      {
       "code": "08.03.01",
       "name": "Magnético 35/16 mm (nuevo)"
      },
      {
       "code": "08.03.02",
       "name": "Magnético 35/16 mm (usado)"
      },
      {
       "code": "08.03.03",
       "name": "Magnético 1/4 pulgada"
      },
      {
       "code": "08.03.04",
       "name": ""
      },
      {
       "code": "08.03.05",
       "name": "Material fotografías escenas"
      },
      {
       "code": "08.03.06",
       "name": "Otros materiales"
      },
      {
       "code": "08.03.07",
       "name": ""
      },
      {
       "code": "08.03.08",
       "name": ""
      }
     ]
    }
   ]
  },
  {
   "code": "09",
   "name": "Laboratorio",
   "subchapters": [
    {
     "code": "09.01",
     "name": "Revelado",
     "accounts": [
      {
       "code": "09.01.01",
       "name": "De imagen color"
      },
      {
       "code": "09.01.02",
       "name": "De imagen B. y N"
      },
      {
       "code": "09.01.03",
       "name": "De internegativo"
      },
      {
       "code": "09.01.04",
       "name": "De Duplicating"
      },
      {
       "code": "09.01.05",
       "name": "De sonido"
      }
     ]
    },
    {
     "code": "09.02",
     "name": "Positivado",
     "accounts": [
      {
       "code": "09.02.01",
       "name": "De imagen color"
      },
      {
       "code": "09.02.02",
       "name": "De imagen B. y N"
      },
      {
       "code": "09.02.03",
       "name": "De interpositivo"
      },
      {
       "code": "09.02.04",
       "name": "De Lavender"
      },
      {
       "code": "09.02.05",
       "name": "De primera copia estándar"
      },
      {
       "code": "09.02.06",
       "name": "De segunda copia estándar"
      }
     ]
    },
    {
     "code": "09.03",
     "name": "Varios",
     "accounts": [
      {
       "code": "09.03.01",
       "name": "Corte de negativo"
      },
      {
       "code": "09.03.02",
       "name": "Descarte"
      },
      {
       "code": "09.03.03",
       "name": "Clasificación y archivo"
      },
      {
       "code": "09.03.04",
       "name": "Sincronización negativos"
      },
      {
       "code": "09.03.05",
       "name": "Otros trabajos"
      },
      {
       "code": "09.03.06",
       "name": "Trucajes"
      },
      {
       "code": "09.03.07",
       "name": "Títulos de crédito"
      },
      {
       "code": "09.03.08",
       "name": "Laboratorio fotografías"
      },
      {
       "code": "09.03.09",
       "name": "Animación"
      },
      {
       "code": "09.03.10",
       "name": "Imágenes de archivo"
      },
      {
       "code": "09.03.11",
       "name": ""
      },
      {
       "code": "09.03.12",
       "name": ""
      }
     ]
    }
   ]
  },
  {
   "code": "10",
   "name": "Seguros",
   "subchapters": [
    {
     "code": "10.01",
     "name": "Seguros",
     "accounts": [
      {
       "code": "10.01.01",
       "name": "Seguro de negativo"
      },
      {
       "code": "10.01.02",
       "name": "Seguro de materiales de rodaje"
      },
      {
       "code": "10.01.03",
       "name": "Seguro de responsabilidad civil"
      },
      {
       "code": "10.01.04",
       "name": "Seguro de accidentes"
      },
      {
       "code": "10.01.05",
       "name": "Seguro de interrupción de rodaje"
      },
      {
       "code": "10.01.06",
       "name": "Seguro de buen fín"
      },
      {
       "code": "10.01.07",
       "name": ""
      },
      {
       "code": "10.01.08",
       "name": "Seguridad Social (Rég. General) (Cuotas de empresa)"
      },
      {
       "code": "10.01.09",
       "name": "Seguridad Social (Rég. Especial) (Cuotas de empresa)"
      }
     ]
    }
   ]
  },
  {
   "code": "11",
   "name": "Gastos generales",
   "subchapters": [
    {
     "code": "11.01",
     "name": "Generales",
     "accounts": [
      {
       "code": "11.01.01",
       "name": "Alquiler de oficina"
      },
      {
       "code": "11.01.02",
       "name": "Personal administrativo"
      },
      {
       "code": "11.01.03",
       "name": "Mensajería"
      },
      {
       "code": "11.01.04",
       "name": "Correo y Telégrafo"
      },
      {
       "code": "11.01.05",
       "name": "Teléfonos"
      },
      {
       "code": "11.01.06",
       "name": "Taxis y gastos de locomoción fuera de fechas de rodaje"
      },
      {
       "code": "11.01.07",
       "name": "Luz, agua, limpieza"
      },
      {
       "code": "11.01.08",
       "name": "Material de oficina"
      },
      {
       "code": "11.01.10",
       "name": "Gestoria Seguros Sociales"
      },
      {
       "code": "11.01.11",
       "name": ""
      }
     ]
    }
   ]
  },
  {
   "code": "12",
   "name": "Gastos de explotación, comercial y financieros",
   "subchapters": [
    {
     "code": "12.01",
     "name": "CRI y copias",
     "accounts": [
      {
       "code": "12.01.01",
       "name": "CRI o Internegativo"
      },
      {
       "code": "12.01.02",
       "name": "Copias"
      }
     ]
    },
    {
     "code": "12.02",
     "name": "Publicidad",
     "accounts": [
      {
       "code": "12.02.01",
       "name": ""
      },
      {
       "code": "12.02.02",
       "name": ""
      },
      {
       "code": "12.02.03",
       "name": ""
      },
      {
       "code": "12.02.04",
       "name": "Trayler (*)"
      },
      {
       "code": "12.02.05",
       "name": "Making off"
      }
     ]
    },
    {
     "code": "12.03",
     "name": "Intereses pasivos",
     "accounts": [
      {
       "code": "12.03.01",
       "name": "Intereses pasivos y gastos de negociación de préstamos"
      }
     ]
    }
   ]
  }
 ]
};
