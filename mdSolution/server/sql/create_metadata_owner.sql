-- Apply once with the DBA-approved migration procedure before deploying ownership checks.
-- Existing metadata remains shared: no inferred or automatic ownership backfill.
CREATE TABLE SOLDESK_AI.TB_METADATA_OWNER (
    RESOURCE_TYPE VARCHAR2(20) NOT NULL,
    RESOURCE_ID NUMBER(10, 0) NOT NULL,
    USER_ID NUMBER(10, 0) NOT NULL,
    CONSTRAINT PK_TB_METADATA_OWNER PRIMARY KEY (RESOURCE_TYPE, RESOURCE_ID),
    CONSTRAINT FK_METADATA_OWNER_USER FOREIGN KEY (USER_ID) REFERENCES SOLDESK_AI.TB_USER(ID),
    CONSTRAINT CK_METADATA_OWNER_TYPE CHECK (RESOURCE_TYPE IN ('word', 'term', 'forbidden'))
);
