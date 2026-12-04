# Independent test PDFs

The seven PDFs in this directory are generated from [the synthetic specification](../../evals/synthetic-fixtures.md). The employer attachment is kept in ignored local storage.

To reproduce the files, run the [generator](../../evals/generate-fixtures.py) with Python 3.13, ReportLab 4.2.5, Pillow 11.1.0, and a licensed TrueType font supporting Polish. These binaries use the [Noto Sans 2.015 regular TTF](https://raw.githubusercontent.com/notofonts/notofonts.github.io/28b15b4b43b7bed62b5cf6e6b0b5ff5846270535/fonts/NotoSans/hinted/ttf/NotoSans-Regular.ttf), distributed under the [SIL Open Font License 1.1](https://github.com/notofonts/latin-greek-cyrillic/blob/c4a321e123e4d4ff315f57f4e0adf294fe3a95be/OFL.txt).

```sh
python3 evals/generate-fixtures.py --font /path/to/NotoSans-Regular.ttf
```
