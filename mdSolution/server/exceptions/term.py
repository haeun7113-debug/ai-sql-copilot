# 용어 생성/수정 시 사용할 서버 에러 타입들


# 수정/삭제/상세 조회할 용어 id가 없을 때 -> 404
class TermNotFoundException(Exception):
    pass


# 프론트가 보낸 단어 id 중 TB_WORD에 없는 게 있을 때 -> 404
class TermWordNotFound(Exception):
    pass


# 마지막 단어가 도메인 단어(domain_yn='Y')가 아닐 때 -> 400
class LastWordNotDomain(Exception):
    pass


# 조합된 물리명이 TB_TERM에 이미 있을 때 -> 409
class TermAlreadyExist(Exception):
    pass


# 논리명/물리명이 200바이트(utf-8) 넘을 때 -> 422
class TermNameTooLong(Exception):
    pass
