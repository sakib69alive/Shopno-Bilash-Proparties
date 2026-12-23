CREATE TABLE "SecurityLedger" (
    "id" TEXT NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "SecurityLedger_pkey" PRIMARY KEY ("id")
);

-- The history is append-only: the database itself refuses to change or remove a row.
CREATE FUNCTION "forbid_security_ledger_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'The security history cannot be changed or deleted';
END;
$$;

CREATE TRIGGER "security_ledger_no_change" BEFORE UPDATE OR DELETE ON "SecurityLedger"
  FOR EACH ROW EXECUTE FUNCTION "forbid_security_ledger_change"();

CREATE TRIGGER "security_ledger_no_truncate" BEFORE TRUNCATE ON "SecurityLedger"
  FOR EACH STATEMENT EXECUTE FUNCTION "forbid_security_ledger_change"();
