# AI 개발 영역
6명은 각자 담당 모듈에서 전처리, 학습, 평가, 추론을 구현한다. 현재 가중치와 학습 로직은 포함하지 않는다.
AI 전용 Python 3.11~3.12 환경을 제안하며 기존 server의 Python 3.14 설정과 분리한다. GPU 환경에 맞춰 PyTorch, Transformers, PEFT 등의 버전을 별도로 합의 후 설치한다.
학습된 어댑터 또는 양자화 모델은 H200 서버에 등록하고 원본 모델 ID/리비전, 토크나이저, 어댑터 구성과 평가 결과를 함께 관리한다. AWQ/FP8은 추론 후보이며 원본/QLoRA로 학습한 뒤 호환 방식으로 배포한다.
추론 서버는 아직 계획용 Stub이며 다음 명령으로 환경 구성 및 API 틀 확인 가능:
```bash
cd mdSolution/ai
uv sync --python 3.12
uv run fastapi dev serving/main.py --port 8001
```
