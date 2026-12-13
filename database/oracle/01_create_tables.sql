-- Optional demo schema; execute once as a dedicated demo schema owner.
CREATE TABLE branches (branch_id NUMBER PRIMARY KEY, branch_name VARCHAR2(100) NOT NULL);
CREATE TABLE sales (sale_id NUMBER PRIMARY KEY, branch_id NUMBER NOT NULL REFERENCES branches(branch_id), sales_amount NUMBER(14,2) NOT NULL, sale_date DATE NOT NULL);
COMMENT ON COLUMN sales.sales_amount IS '매출액 (만원)';
CREATE VIEW demo_sales AS SELECT b.branch_name, s.sales_amount FROM sales s JOIN branches b ON b.branch_id=s.branch_id;
