from sqlalchemy.orm import Session
from sqlalchemy import select, func, or_
from schemas.term import TermReturn, TermCreate, TermUpdate, TermListReturn
from repository.models.term import Term
from repository.models.word import Word
from repository.models.forbiddenWord_model import ForbiddenWord
from repository.models.member import User
from services.metadata_permissions import record_owner
import math
from services.dictionary_search import normalized_column, normalize
from exceptions.term import (
    TermAlreadyExist,
    TermNameTooLong,
    TermNotFoundException,
    TermWordNotFound,
    LastWordNotDomain,
)


# 용어 사전 만드는 규칙들을 정해야 함
# 일단 프론트에서 선택한 단어를 받아줘야 함. 프론트에서 선택한 단어의 ID를 보냄 -> 서버가 TB_WORD에서 ID일치하는 단어 꺼내옴
# 만약에 ID 일치하는 단어가 없다? 404 에러
# 단어의 개수는 필수적으로 1개 이상이여야 함 => schemas 에서 Field(min_length=1) 로 들어올때 검사하는게 편함
# 마지막 단어는 반드시 "도메인 단어(Y)여야 함. => 타입, 사이즈 정해짐
# 논리명은 단어마다 '_' 로 이어준다.
# 물리명도 동일하게 '_'로 이어준다. 반드시 대문자로 조합
# 완성된 용어의 물리명은 unique 해야 한다. => 중복 불가
# 용어를 수정 시 물리명 중복 검사할때 물리명의 변경이 없으면 중복 검사를 생략해야함
# 논리명, 물리명의 사이즈는 varchar2(200)으로 정함. -> 각각의 사이즈를 체크해줘야함
# len(term_nm)으로 사이즈 재면 글자 수라, 한글의 경우 67자 부터 200바이트를 넘게 됨 => .encode("utf-8") 사용해야 함
# 같은 단어의 연속 반복은 금지할지 말지 나중에 고민 -> ex: 고객_고객_명  -> 이걸 허용할지 말지


# TODO: select_terms(db, page, size, keyword)
#   - select_words 참고: keyword 로 term_nm / term_phy_nm 검색, id desc 정렬, offset 페이지네이션
def select_terms(db: Session, page: int, size: int, criteria: str, keyword: str):
    # 쿼리 정의
    query = db.query(Term)

    # criteria : "", LOGICAL, PHYSICAL
    if keyword:
        normalized_keyword = normalize(keyword) or keyword
        if criteria == "":
            query = query.filter(
                or_(
                    normalized_column(Term.term_nm).contains(normalized_keyword, autoescape=True),
                    normalized_column(Term.term_phy_nm).contains(normalized_keyword, autoescape=True),
                )
            )
        elif criteria == "LOGICAL":
            query = query.filter(normalized_column(Term.term_nm).contains(normalized_keyword, autoescape=True))
        elif criteria == "PHYSICAL":
            query = query.filter(normalized_column(Term.term_phy_nm).contains(normalized_keyword, autoescape=True))

    total = query.count()
    offset = (page - 1) * size
    total_pages = math.ceil(total / size)
    target_terms = query.order_by(Term.id.desc()).offset(offset).limit(size).all()

    return {
        "items": target_terms,
        "total": total,
        "page": page,
        "size": size,
        "total_pages": total_pages,
        "criteria": criteria,
        "keyword": keyword,
    }


# select_term(db, id)
# 없으면 TermNotFoundException


# 단어 수정/생성 공용 함수
# 단어 id를 받아서 일단 단어가 존재하는지 체크
# 고객_고객_명 처럼 같은 단어가 중복 사용될때 id를 [5,5,8]로 보낸다하면 len(set(word_ids))로 중복을 없앤 개수와 비교해야 정확함
def compose_term(db: Session, word_ids: list[int]):

    # word_ids = [5,3,9] 라고 가정
    check_words = db.scalars(
        select(Word).where(Word.id.in_(word_ids))
    ).all()  # DB에서 단어 조회 => DB에서 단어들 보여주는건 인덱스 순이라 용어의 단어순으로 다시 재배열 필요
    # [ Word(id=3, 주문), Word(id=5, 고객), Word(id=9, 번호) ]

    if (
        len(check_words) != len(set(word_ids))
    ):  # 사용된 단어의 id를 조회해서 개수 체크된것 != word_ids의 개별 개수, set()은 중복을 제외해줌
        raise TermWordNotFound

    word_map = {
        w.id: w for w in check_words
    }  # { 3: Word(id=3, 주문), 5: Word(id=5, 고객), 9: Word(id=9, 번호),} => id로 단어 꺼낼수 있게
    words = [
        word_map[i] for i in word_ids
    ]  # [ Word(id=5, 고객), Word(id=3, 주문), Word(id=9, 번호) ]  => word_ids의 순으로 다시 재배열

    if words[-1].domain_yn == "N":  # 마지막 글자가 일반단어면 에러
        raise LastWordNotDomain

    # 논리명/물리명 조합시키기
    term_nm = "_".join(w.logical_nm for w in words)
    term_phy_nm = "_".join(w.physical_nm for w in words)

    if (
        len(term_nm.encode("utf-8")) > 200 or len(term_phy_nm) > 200
    ):  # 논리명은 한글 데이터 => encode("utf-8")로 길이 측정해야 함
        raise TermNameTooLong

    return {
        "term_nm": term_nm,
        "term_phy_nm": term_phy_nm,
        "data_type": words[-1].data_type,
        "data_size": words[-1].data_size,
    }


def create_term(db: Session, data: TermCreate, user: User):

    composed = compose_term(db, data.word_ids)

    # Term 테이블에 새로 만들려는 물리명하고 일치하는거 있는지 체크
    check_physicalNm = db.scalar(
        select(Term).where(Term.term_phy_nm == composed["term_phy_nm"])
    )
    if check_physicalNm:
        raise TermAlreadyExist

    new_term = Term(
        term_nm=composed["term_nm"],
        term_phy_nm=composed["term_phy_nm"],
        data_type=composed["data_type"],
        data_size=composed["data_size"],
        term_desc=data.term_desc,
    )

    db.add(new_term)
    try:
        db.flush()
        record_owner(db, "term", new_term.id, user)
        db.commit()
    except Exception:
        db.rollback()
        raise
    db.refresh(
        new_term
    )  # refresh => 시퀀스로 생기는 id와 자동 생성되는 created_dt/updated_dt가 채워짐

    return new_term


# TODO: update_term(db, id, data: TermUpdate)
#   - 용어 없으면 TermNotFoundException
#   - _compose_term 호출 -> 물리명이 기존과 같으면 중복 검사 생략
#   - data_size 는 None 이어도 항상 덮어쓰기 (word update 처럼 None 일 때 이전 값 남는 버그 만들지 않기)

# TODO: delete_term(db, id)
#   - 없으면 TermNotFoundException
