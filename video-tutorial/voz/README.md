# Muestras de voz femenina (revisión)

Scripts con los que se generaron las muestras A, B y C de `entregables/revision/` (ver `entregables/revision/voces.md`).

1. `referencia-slr61.py <wav dir> <line_index_female.tsv> <hablante> <salida.wav>`: arma una referencia de unos 11 s con frases afirmativas de una hablante del corpus SLR61 (openslr.org/61, CC BY-SA 4.0). Hablantes usadas: A `arf_06592`, B `arf_02121`.
2. `chatterbox-tomas.py <modelo> <t3.safetensors> <referencia> <A|B> <exageración> <cfg>`: 3 tomas por frase (Chatterbox, MIT). A: `ResembleAI/Chatterbox-Multilingual-es-mx-latam` (`t3_es_mx_latam.safetensors` + `s3gen_v3.pt` como `s3gen.pt`); B: `ResembleAI/chatterbox` (`t3_mtl23ls_v3.safetensors`). Exageración 0,45, cfg 0,25.
3. `elegir-tomas.py <dir> <A|B>`: elige por frase la toma cuya transcripción (Whisper small) más se parece al texto.
4. `armar-muestra.py <A|B> 13.8`: une las frases con pausas y lleva el ritmo a 155–165 palabras/min (estiramiento ≤ 13 %), −16 LUFS.
5. `kokoro.py ef_dora 0.83 <salida.wav> "<texto>"`: muestra C (Kokoro-82M, Apache 2.0) con pronunciación `es-419`.

Video de cada muestra: `python3 compose/compose.py voz --wav <wav> --titulo ... --detalle ... --texto <txt> --out <mp4>`.
