"""Extrae textos por coordenada de la primera hoja de un XLSX, sin modificarlo."""
import json
import sys
import xml.etree.ElementTree as xml
import zipfile

xmlns = {"s": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
with zipfile.ZipFile(sys.argv[1]) as book:
    strings = []
    if "xl/sharedStrings.xml" in book.namelist():
        shared = xml.fromstring(book.read("xl/sharedStrings.xml"))
        strings = ["".join(node.itertext()) for node in shared.findall("s:si", xmlns)]
    sheet = xml.fromstring(book.read("xl/worksheets/sheet1.xml"))
    output = {}
    for cell in sheet.findall(".//s:c", xmlns):
        raw = cell.findtext("s:v", namespaces=xmlns)
        if cell.get("t") == "s" and raw is not None:
            raw = strings[int(raw)]
        elif cell.get("t") == "inlineStr":
            raw = "".join(node.text or "" for node in cell.findall(".//s:t", xmlns))
        if raw is not None:
            output[cell.get("r")] = raw
    print(json.dumps(output))
