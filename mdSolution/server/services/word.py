from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_
from repository.models.word import Word
from repository.models.forbiddenWord_model import ForbiddenWord
from schemas.word import WordUpdate, WordCreate
import math
from exceptions.word import (
    WordNotFoundException,
    WordIsForbiddenWord,
    WordAlreadyExist,
    DTypeNotInCommonCode,
    DSizeRequired,
)
from services.commonCode import select_commonCode
from repository.models.member import User
from services.metadata_permissions import record_owner, require_owner, remove_owner


# CRUD 구현하기
# 목록 조회 : GET + /words
# 상세 조회 : GET + /words/{id}
# 등록 : POST + /words
# 수정 : PUT + /words/{id}
# 삭제 : DELETE + /words/{id}

# 구현해야할 로직들
# 논리명은 중복 허용, 물리명은 중복 허용 안함 - DB의 physical_nm에 unique 속성 추가 건의 ==== 이걸 바탕으로 코드 작성해봄
# 금지어를 논리명도 포함할지는 다음주에 상의해봐야할것 -> 검색할때 논리명, 물리명
# 선택한 단어가 금지어가 아닌지 (단어 더해서 컬럼 만들때)
# 아래의 것들은 models/word.py에서 값의 제약을 먼저 걸어줘야 함. 만나서 상의
# 데이터타입이 DB에서 허용된 값 인지
# 등록할때 DB에서 정해둔 타입에 맞는 사이즈인지

# 단어 리스트를 보여주고 도메인 여부에 따라 보여주는 것도 구현
# 전체 리스트  |  도메인 Y 인 단어들   |  도메인 N 인 단어들
# - radio 선택창으로 도메인 여부에 따른 단어들 보여주게끔 (선택해서 검색)


# 중복/금지어 체크 확인 함수, 또한 물리명을 대문자로 할지 소문자로 할지 항상 통일 시켜놔야함!
def validity_check(db: Session, physical_nm: str):
    # 먼저 물리명 타입에 맞는지 검사 -> 등록/수정은 스키마의 Field, 중복 확인은 Query 가 처리

    check_duplicate = select(Word.physical_nm).where(
        Word.physical_nm == physical_nm.upper()
    )
    check_duplicatedWord = db.scalar(check_duplicate)
    if check_duplicatedWord is not None:
        raise WordAlreadyExist

    # 금지어 체크 함수
    # 비교문의 오른쪽 pyshical.nm 은 파이썬 문자열이라 .upper() 사용 가능함
    # 비교문의 왼쪽 ForbiddenWord.physical_nm은 문자열이 아니라 DB 컬럼임. SQL을 만들기 위한 객체러 SQL의 UPPER()함수를 써야함
    check_forbidden = select(ForbiddenWord.physical_nm).where(
        func.upper(ForbiddenWord.physical_nm) == physical_nm.upper()
    )
    check_forbiddenWord = db.scalar(check_forbidden)
    if check_forbiddenWord is not None:
        raise WordIsForbiddenWord


NO_SIZE_TYPES = ["DATE", "TIMESTAMP", "CLOB"]


# 단어들 여러개 조회 함수 (page, size, criteria, keyword)
def select_words(
    db: Session,
    page: int,
    size: int,
    criteria: str,
    keyword: str,
    data_type: str,
    domain_yn: str,
):

    # 쿼리 정의
    query = db.query(Word)

    # 키워드 종류를 생각해봄
    # 1. 한글로 해당 단어가 존재하나 검색 => keyword : ln (logical_name)
    # 2. 영어로 해당 물리명이 존재하나 검색 => keyword  : pn (physical_name)
    # TB_WORD에서 물리명은 다 대문자임. 다 대문자로 바꿔서 비교해야 함
    # criteria 값으로 전체 "" 가 들어올때 처리도 해줘야함.
    # 어쨋든 keyword값이 들어와서 검색되기 때문에 criteria = "", keyword={keyword}
    # keyword가 존재하고 criteria = "" ==> 논리명/물리명중에서 keyword값이 있는거만 select
    if keyword:
        if criteria == "":
            query = query.filter(
                or_(
                    Word.logical_nm.contains(keyword),
                    Word.physical_nm.contains(keyword.upper()),
                )
            )
        elif criteria == "LOGICAL":
            query = query.filter(Word.logical_nm.contains(keyword))
        elif criteria == "PHYSICAL":
            query = query.filter(Word.physical_nm.contains(keyword.upper()))
    if data_type:
        query = query.filter(Word.data_type == data_type.upper())
    # 전체선택 => domain_yn 값으로 파라미터를 아예 가지고 오면 안됨 => None 들어와서 아래 조건문 실행안됨 => 전체 쿼리 가져옴
    if domain_yn:
        query = query.filter(Word.domain_yn == domain_yn.upper())

    total = query.count()
    offset = (page - 1) * size
    # 최신순 정렬 / 한글 이름별 정렬
    # 최신순 정렬 + 한 페이지에 보여줄 단어 개수 제한 (size)
    target_words = query.order_by(Word.id.desc()).offset(offset).limit(size).all()
    # target_words = query.order_by(Word.logical_nm.asc()).offset(offset).limit(size).all()

    total_pages = math.ceil(total / size)  # 총 페이지수 구하기

    return {
        "items": target_words,
        "total": total,
        "page": page,
        "size": size,
        "total_pages": total_pages,
        "criteria": criteria,
        "keyword": keyword,
        "data_type": data_type,
        "domain_yn": domain_yn,
    }


# 단어 하나 상세 정보 보여주기, 단어 상세정보 페이지 들어가서 수정, 삭제 할수 있게 하는게 목표
def select_word(db: Session, id: int):
    stmt = select(Word).where(Word.id == id)

    target_word = db.scalar(stmt)
    if target_word is None:
        raise WordNotFoundException

    return target_word


# TB_WORD에 단어 등록하기
# 물리명 중복되는지 체크
# 등록할 단어가 금지어인지 확인
def create(db: Session, data: WordCreate, user: User):
    validity_check(db=db, physical_nm=data.physical_nm)

    # 현재 data_form은 클래스 객체가 아니라 딕셔너리 구조임.
    # 파이썬에서 딕셔너리에 접근하려면 ['~~']으로 접근해야 함
    data_form = select_commonCode(db=db)["dType"]
    available_dType = [item["code_val"] for item in data_form]

    if data.data_type.upper() not in available_dType:
        raise DTypeNotInCommonCode

    # 사이즈 없는 타입이면 None, 사이즈가 필요한 타입인데 비어 있으면 예외
    if data.data_type.upper() in NO_SIZE_TYPES:
        data.data_size = None
    elif data.data_size is None:
        raise DSizeRequired

    new_word = Word(
        logical_nm=data.logical_nm,
        physical_nm=data.physical_nm.upper(),
        data_type=data.data_type.upper(),
        data_size=data.data_size,
        domain_yn=data.domain_yn,
        des=data.des,
    )
    db.add(new_word)
    try:
        db.flush()
        record_owner(db, "word", new_word.id, user)
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(new_word)
    return new_word


# TB_WORD 하기
# 수정가능한 정보는 logical, physical, data_type, data_size, domain_yn, des
# 수정할때도 물리명 중복되는지, 금지된 물리명인지는 반드시 체크해야함
# TODO : 수정할때 data_size가 null이면 if문에서 걸림 -> DB에 data_size가 그대로 남음
# -> 이거 수정해야함
# 뭔 소리냐? 타입이 data, timestamp, clob면 data_size의 값이 없는 None 상태로 들어옴
# 수정시에는 기존의 저장된 타입과 사이즈를 수정할 수 있음 -> 위의 3타입 선택시 DB에 저장된 data_size를 null로 바꿔야함
# 저 3타입 이외의 타입에서 data_size가 들어오면 update
# 저 3개의 타입이 들어오면 data_size = None
def update(db: Session, id: int, data: WordUpdate, user: User):

    target_word = db.get(Word, id)

    if target_word is None:
        raise WordNotFoundException

    require_owner(db, "word", id, user)

    # 공통코드 조회
    data_form = select_commonCode(db=db)["dType"]
    available_dType = [item["code_val"] for item in data_form]

    target_word.logical_nm = data.logical_nm

    # 물리명을 수정할때는 저장된 물리명과 다를때만 검사
    if data.physical_nm.upper() != target_word.physical_nm:
        validity_check(db=db, physical_nm=data.physical_nm.upper())
        target_word.physical_nm = data.physical_nm.upper()

    target_word.domain_yn = data.domain_yn

    if data.data_type.upper() in available_dType:
        target_word.data_type = data.data_type.upper()
    else:
        raise DTypeNotInCommonCode

    # 사이즈 없는 타입이면 size = None, 사이즈 필요한 타입인데 입력 안하면 에러
    if data.data_type.upper() in NO_SIZE_TYPES:
        data.data_size = None
    elif data.data_size is None:
        raise DSizeRequired

    target_word.data_size = data.data_size     # 사이즈 업데이트

    # 설명은 반드시 필수
    target_word.des = data.des

    db.commit()
    return id


# TB_WORD 단어 하나 삭제하기
def delete(db: Session, id: int, user: User):
    target_word = db.get(Word, id)

    if target_word is None:
        raise WordNotFoundException

    require_owner(db, "word", id, user)
    remove_owner(db, "word", id)
    db.delete(target_word)
    db.commit()
    return id


# 이제 해야할건 단어 + 단어 => 새 컬럼명 만들때 규칙 짜기
# 도메인 Y 는 맨 마지막 -> data_type, data_size
