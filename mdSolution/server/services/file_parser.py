"""Runs in a short-lived worker. Writes only validated preview/statistics files."""

import csv
import io
import json
import math
import sys
import warnings
from pathlib import Path
from zipfile import ZipFile

MAX_ROWS = 100_000
MAX_COLUMNS = 100
MAX_CELLS = 1_000_000
MAX_SHEETS = 16
MAX_TEXT = 20_000
MAX_PREVIEW_ROWS = 20
MAX_CELL_TEXT = 1_024
IMAGE_FORMATS = {".png": "PNG", ".jpg": "JPEG", ".jpeg": "JPEG", ".webp": "WEBP"}


class ParseError(ValueError):
    pass


def check_table_size(rows, columns, remaining=MAX_CELLS):
    if rows > MAX_ROWS or columns > MAX_COLUMNS or rows * columns > remaining:
        raise ParseError("테이블의 행, 열 또는 셀 수가 분석 한도를 초과했습니다.")


def decode_text(path, encodings=("utf-8-sig", "cp949")):
    data = path.read_bytes()
    if data.startswith((b"\x7fELF", b"%PDF-", b"PK\x03\x04", b"\x89PNG", b"\xff\xd8\xff")):
        raise ParseError("파일 확장자와 실제 형식이 일치하지 않습니다.")
    for encoding in encodings:
        try:
            decoded = data.decode(encoding)
        except UnicodeError:
            continue
        if any(ord(char) < 32 and char not in "\r\n\t" for char in decoded):
            break
        return decoded
    raise ParseError("텍스트 파일 형식 또는 인코딩을 확인해 주세요.")


def scalar(value):
    if value is None or isinstance(value, (str, bool, int, float)):
        return value
    if isinstance(value, (list, dict)):
        return json.dumps(value, ensure_ascii=False, allow_nan=False)
    return value.isoformat() if hasattr(value, "isoformat") else str(value)


def clean_headers(labels):
    result = []
    used = set()
    for index, label in enumerate(labels, 1):
        name = "" if label is None else str(label).strip()
        name = name or f"열 {index}"
        if len(name) > 256:
            raise ParseError("컬럼 이름은 최대 256자까지 지원합니다.")
        unique = name
        suffix = 2
        while unique in used:
            unique = f"{name}.{suffix}"
            suffix += 1
        used.add(unique)
        result.append(unique)
    return result


def read_csv(path, pd):
    text = decode_text(path)
    csv.field_size_limit(512 * 1024)
    reader = csv.reader(io.StringIO(text, newline=""), strict=True)
    header = next((row for row in reader if row), None)
    if not header or not any(cell.strip() for cell in header):
        raise ParseError("CSV에서 컬럼 이름을 찾을 수 없습니다.")
    for index, row in enumerate(reader, 1):
        check_table_size(index, len(header))
        if len(row) > len(header):
            raise ParseError("CSV 데이터의 열 수가 헤더보다 많습니다.")
    check_table_size(0, len(header))
    return pd.read_csv(
        io.StringIO(text), header=0, names=clean_headers(header),
        keep_default_na=False, na_values=[""], dtype_backend="numpy_nullable",
    )


def unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ParseError("JSON 객체에 중복된 키가 있습니다.")
    return result


def reject_json_constant(_value):
    raise ParseError("JSON의 숫자는 유한한 값이어야 합니다.")


def read_json(path, pd):
    data = json.loads(
        decode_text(path, ("utf-8-sig",)), object_pairs_hook=unique_object, parse_constant=reject_json_constant,
    )
    if isinstance(data, dict):
        if data and all(isinstance(values, list) for values in data.values()):
            lengths = {len(values) for values in data.values()}
            if len(lengths) != 1:
                raise ParseError("JSON의 컬럼 길이가 서로 다릅니다.")
            check_table_size(next(iter(lengths)), len(data))
            frame = pd.DataFrame({key: [scalar(value) for value in values] for key, values in data.items()})
            frame.columns = clean_headers(frame.columns)
            return frame
        data = [data]
    if not isinstance(data, list) or not data or not all(isinstance(item, dict) for item in data):
        raise ParseError("JSON은 객체, 객체 배열 또는 컬럼별 배열이어야 합니다.")
    columns = {}
    for index, row in enumerate(data, 1):
        columns.update(dict.fromkeys(row))
        check_table_size(index, len(columns))
    if not columns:
        raise ParseError("JSON에서 컬럼을 찾을 수 없습니다.")
    frame = pd.DataFrame.from_records([{key: scalar(value) for key, value in row.items()} for row in data])
    frame.columns = clean_headers(frame.columns)
    return frame


def validate_workbook(path):
    with ZipFile(path) as archive:
        entries = archive.infolist()
        if len(entries) > 512 or sum(entry.file_size for entry in entries) > 64 * 1024 * 1024:
            raise ParseError("Excel 압축 해제 한도를 초과했습니다.")
        names = archive.namelist()
        if ("xl/workbook.xml" not in names or "[Content_Types].xml" not in names
                or len(set(names)) != len(names)
                or any(entry.flag_bits & 1 for entry in entries)):
            raise ParseError("지원하는 XLSX 통합 문서가 아닙니다.")
        content_types = archive.read("[Content_Types].xml").lower()
        if b"macroenabled" in content_types or any("vbaproject" in name.lower() for name in names):
            raise ParseError("매크로가 포함된 Excel 파일은 지원하지 않습니다.")


def read_workbook(path, pd):
    from openpyxl import load_workbook

    validate_workbook(path)
    # Reading with an open file also lets the stored original have no extension.
    with path.open("rb") as source:
        workbook = load_workbook(source, read_only=True, data_only=True, keep_links=False)
        try:
            if not 1 <= len(workbook.worksheets) <= MAX_SHEETS:
                raise ParseError("Excel 워크시트는 최대 16개까지 지원합니다.")
            remaining = MAX_CELLS
            for sheet in workbook.worksheets:
                if not 1 <= len(sheet.title) <= 128:
                    raise ParseError("Excel 시트 이름의 길이를 확인해 주세요.")
                # Dimension metadata can be stale. Measure the streamed rows instead.
                sheet.reset_dimensions()
                rows = sheet.iter_rows(values_only=True)
                header = next(rows, ())
                width = len(header)
                check_table_size(0, width)
                values = []
                for row in rows:
                    width = max(width, len(row))
                    check_table_size(len(values) + 1, width, remaining)
                    values.append(row)
                remaining -= len(values) * width
                labels = clean_headers([*header, *([None] * (width - len(header)))])
                frame = pd.DataFrame(values).reindex(columns=range(width))
                frame.columns = labels
                yield sheet.title, frame
        finally:
            workbook.close()


def preview_cell(value, pd):
    if pd.isna(value):
        return None
    if hasattr(value, "item"):
        value = value.item()
    value = scalar(value)
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value[:MAX_CELL_TEXT] + "…" if isinstance(value, str) and len(value) > MAX_CELL_TEXT else value


def summarize(frame, sheet, pd):
    frame = frame.convert_dtypes()
    missing = {}
    numeric = {}
    for name, series in frame.items():
        if pd.api.types.is_numeric_dtype(series) and not pd.api.types.is_bool_dtype(series):
            values = [value for value in series.dropna().tolist() if isinstance(value, int) or math.isfinite(value)]
            if len(values) + int(series.isna().sum()) != len(series):
                series = series.mask(series.isin([float("inf"), -float("inf")]))
                frame[name] = series
            try:
                total = sum(values) if pd.api.types.is_integer_dtype(series) else math.fsum(values)
            except OverflowError:
                total = None
            numeric[name] = {
                "sum": total if values else None,
                "mean": math.fsum(value / len(values) for value in values) if values else None,
                "min": min(values, default=None),
                "max": max(values, default=None),
            }
        missing[name] = int(series.isna().sum())
    rows = [
        [preview_cell(value, pd) for value in row]
        for row in frame.head(MAX_PREVIEW_ROWS).itertuples(index=False, name=None)
    ]
    return {
        "preview": {
            "kind": "table", "sheet": sheet,
            "columns": [{"name": name, "dtype": str(dtype)} for name, dtype in frame.dtypes.items()],
            "rows": rows, "truncated": len(frame) > MAX_PREVIEW_ROWS,
        },
        "statistics": {
            "sheet": sheet, "row_count": len(frame), "column_count": len(frame.columns),
            "missing_count": sum(missing.values()), "missing_by_column": missing,
            "duplicate_count": int(frame.duplicated().sum()) if len(frame.columns) else 0,
            "numeric": numeric,
        },
    }


def read_pdf(path):
    import pypdf

    pypdf.overwrite_configuration(
        maximum_declared_stream_length=16 * 1024 * 1024,
        array_based_stream_maximum_output_length=16 * 1024 * 1024,
        zlib_maximum_output_length=16 * 1024 * 1024,
        lzw_maximum_output_length=16 * 1024 * 1024,
        run_length_maximum_output_length=16 * 1024 * 1024,
        jbig2_maximum_output_length=16 * 1024 * 1024,
        brotli_maximum_output_length=16 * 1024 * 1024,
        stream_decoding_work_maximum_length=48 * 1024 * 1024,
        page_tree_maximum_entries=2_000,
        jbig2dec_binary=None,
    )
    with path.open("rb") as source:
        if not source.read(8).startswith(b"%PDF-"):
            raise ParseError("PDF 파일 헤더가 올바르지 않습니다.")
        source.seek(0)
        reader = pypdf.PdfReader(source, strict=True)
        if reader.is_encrypted:
            raise ParseError("암호화된 PDF는 지원하지 않습니다.")
        if len(reader.pages) > 200:
            raise ParseError("PDF는 최대 200페이지까지 지원합니다.")
        parts = []
        remaining = MAX_TEXT + 1
        for page in reader.pages:
            part = page.extract_text() or ""
            if not part:
                continue
            if parts:
                part = "\n\n" + part
            parts.append(part[:remaining])
            remaining -= len(parts[-1])
            if not remaining:
                break
        return "".join(parts)


def validate_image(path, extension):
    from PIL import Image

    Image.MAX_IMAGE_PIXELS = 16_000_000
    warnings.simplefilter("error", Image.DecompressionBombWarning)
    with Image.open(path, formats=[IMAGE_FORMATS[extension]]) as image:
        frame_count = getattr(image, "n_frames", 1)
        if image.width * image.height * frame_count > Image.MAX_IMAGE_PIXELS:
            raise ParseError("이미지의 전체 픽셀 수가 처리 한도를 초과했습니다.")
        image.verify()
    with Image.open(path, formats=[IMAGE_FORMATS[extension]]) as image:
        for frame_index in range(frame_count):
            image.seek(frame_index)
            image.load()


def parse(directory, extension):
    path = directory / "original"
    if extension in IMAGE_FORMATS:
        validate_image(path, extension)
        return []
    if extension in {".txt", ".pdf"}:
        text = read_pdf(path) if extension == ".pdf" else decode_text(path)
        result = {"preview": {"kind": "text", "text": text[:MAX_TEXT], "truncated": len(text) > MAX_TEXT}}
        write_result(directory / "0.json", result)
        return []

    import pandas as pd

    if extension == ".xlsx":
        sheets = read_workbook(path, pd)
    else:
        frame = read_csv(path, pd) if extension == ".csv" else read_json(path, pd)
        sheets = [(None, frame)]
    names = []
    for index, (sheet, frame) in enumerate(sheets):
        write_result(directory / f"{index}.json", summarize(frame, sheet, pd))
        if sheet is not None:
            names.append(sheet)
    return names


def write_result(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, allow_nan=False), encoding="utf-8")


if __name__ == "__main__":
    directory = Path(sys.argv[1])
    try:
        result = {"sheets": parse(directory, sys.argv[2])}
    except ParseError as error:
        result = {"error": str(error)}
    except Exception:
        # Parser exceptions may embed filenames or user data. Do not log them.
        result = {"error": "파일 형식이 올바르지 않거나 분석 한도를 초과했습니다."}
    write_result(directory / "parsed.json", result)
