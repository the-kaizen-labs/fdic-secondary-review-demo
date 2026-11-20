"""Generate the synthetic deposit-insurance evidence corpus.

Every document is rendered from a case specification as a marked-up master. Ownership facts are
wrapped as {{type|text}}. The clean text and the answer key are derived from the master, so offsets
are correct by construction. Coverage answers are computed from the same case specification.
Python 3 standard library only. Deterministic for a given seed.
"""
import csv
import json
import os
import random
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from clauses import (AMEND_EXTRA, AMEND_RECITALS, BLOCKS, CERT_EXCERPT, CERT_POWERS, ESCROW_EXTRA, MINORS,  # noqa: E402
                     MORE_BLOCKS, POD_TERMS, PRIVACY, SIG_TERMS)

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else ".").resolve()
R = random.Random(20261113)
CLOSE = "2026-11-13"
CLOSE_LONG = "November 13, 2026"
BANK = "Harbor Vale Bank"
BANK_FULL = "Harbor Vale Bank (fictional)"
LIMIT = 25_000_000
BANNER = "SYNTHETIC DOCUMENT — generated for testing. Not an authentic record of any organization, including the FDIC."
FOOTER = "SYNTHETIC DOCUMENT — fictional institution, people and amounts. Not an authentic record of any organization."
MARK = re.compile(r"\{\{([a-z_]+)\|([^{}|]+)\}\}")

FIRST = ["Adela", "Bram", "Corin", "Delphine", "Ewan", "Fiora", "Gideon", "Hollis", "Ines", "Jory", "Kestrel", "Lisbet",
         "Marek", "Noelle", "Orrin", "Pernilla", "Quill", "Rosalind", "Soren", "Tamsin", "Ulric", "Verity", "Wystan",
         "Xanthe", "Yorick", "Zelda", "Anselm", "Brielle", "Cassian", "Dorit", "Emeric", "Fenna", "Galen", "Hesper",
         "Ivo", "Jessamy", "Kasimir", "Linnea", "Magnus", "Nerys", "Osric", "Petra", "Rafferty", "Sabine", "Tobiah",
         "Ursa", "Valen", "Wren", "Ysolde", "Zander"]
LAST = ["Ashgrove", "Blackwood", "Calloway", "Darrowby", "Ellery", "Fairhurst", "Greaves", "Holloway", "Ingleby",
        "Jessop", "Kittering", "Lindqvist", "Marchetti", "Northcote", "Okonkwo-Hale", "Pemberton", "Quarrie",
        "Ravensworth", "Sallow", "Thistlewood", "Underhill", "Vantongeren", "Whitlock", "Yardley", "Zoller",
        "Abernethy", "Brackett", "Castellan", "Dunmore", "Esterhay"]
STREETS = ["Tidewater Lane", "Larkspur Court", "Quarry Hill Road", "Beacon Row", "Millrace Way", "Osprey Drive",
           "Copperleaf Terrace", "Saltmarsh Road", "Kingfisher Close", "Granary Street"]
TOWNS = ["Alder Point", "Wexcombe", "North Fallow", "Brindle Harbor", "Elmstead Crossing"]
CHARITIES = [("Alder Point Literacy Fund", True), ("Wexcombe Coastal Trust for Wildlife", True),
             ("Friends of the Brindle Harbor Lighthouse", False)]
AGENTS = ["Cobbleway Title & Escrow LLC", "Saltmarsh Settlement Services Inc.", "Northcote Closing Agents LLC",
          "Ferrule Escrow Partners", "Tidewater Custody Group LLC"]

used_names = set()
used_pairs = set()


def _claim(first, surname):
    if (first, surname) in used_pairs:
        return None
    used_pairs.add((first, surname))
    n = f"{first} {R.choice(['A.', 'J.', 'M.', 'R.', 'T.', 'L.', ''])} {surname}".replace("  ", " ")
    used_names.add(n)
    return n


def person():
    while True:
        n = _claim(R.choice(FIRST), R.choice(LAST))
        if n:
            return n


L4 = {}


def last4(name=None):
    if name is None:
        return f"{R.randint(1000, 9999)}"
    return L4.setdefault(name, f"{R.randint(1000, 9999)}")


def addr():
    return f"{R.randint(12, 980)} {R.choice(STREETS)}, {R.choice(TOWNS)}, MD"


acct_seq = iter(range(1100, 9999, 37))
dep_seq = iter(range(40021, 99999, 113))


def acct():
    return f"HV-{next(acct_seq):04d}-{R.randint(1000, 9999)}"


def dep_id():
    return f"D{next(dep_seq):06d}"


def usd(c):
    return f"${c / 100:,.2f}"


def m(kind, text):
    return "{{%s|%s}}" % (kind, text)


def date_before(days_min, days_max):
    import datetime as dt
    d = dt.date(2026, 11, 13) - dt.timedelta(days=R.randint(days_min, days_max))
    return d.strftime("%B %-d, %Y"), d.isoformat()


def date_after(days):
    import datetime as dt
    d = dt.date(2026, 11, 13) + dt.timedelta(days=days)
    return d.strftime("%B %-d, %Y"), d.isoformat()


# ---------------------------------------------------------------- document renderers

def fdic_head(form, title, account_numbers, depositor):
    return [f"# Federal Deposit Insurance Corporation", f"# {title.upper()}", f"Form {form} (synthetic completed copy; layout follows the public form)", "",
            *PRIVACY.split("\n"), "",
            "## SECTION I - FINANCIAL INSTITUTION",
            f"1. Name: {BANK}   2. Closing Date: {m('closing_date', CLOSE_LONG)}",
            f"3. Account Number(s): {', '.join(m('account_number', a) for a in account_numbers)}   4. Depositor ID: {depositor}", ""]


ATTEST = ["This declaration is made to induce the Federal Deposit Insurance Corporation to pay insurance covering the Account(s), to the extent the Account(s) is (are) covered by insurance.",
          "This declaration, under penalty of perjury, is executed pursuant to 28 U.S.C. § 1746.",
          "I declare under penalty of perjury that the foregoing is true and correct."]
PENALTY = "THE PENALTY FOR KNOWINGLY MAKING OR INVITING RELIANCE ON ANY FALSE, FORGED, OR COUNTERFEIT STATEMENT, DOCUMENT OR THING FOR THE PURPOSE OF INFLUENCING IN ANY WAY THE ACTION OF THE FEDERAL DEPOSIT INSURANCE CORPORATION IS A FINE OF NOT MORE THAN $1,000,000 OR IMPRISONMENT FOR NOT MORE THAN THIRTY YEARS, OR BOTH (18 U.S.C. § 1007)."


def bene_rows(benes):
    out = ["| Beneficiary | Last 4 of Tax ID | Type (Primary or Contingent) | If individual, living at time of bank failure? | If charity, active and IRS-recognized? |",
           "| --- | --- | --- | --- | --- |"]
    for b in benes:
        tag = b["tag"]
        living = "N/A" if b.get("charity") else ("Yes" if b.get("living", True) else "No")
        irs = "N/A" if not b.get("charity") else ("Yes" if b.get("irs", True) else "No")
        out.append(f"| {m(tag, b['name'])} | {b.get('l4') or 'N/A'} | {b['kind']} | {living} | {irs} |")
    return out


def doc_7200_27(c, trust_name, accts, trustees, grantors, benes, signed_by=None):
    L = fdic_head("7200/27", "Declaration for Trust Account", accts, c["depositor"])
    L += ["## SECTION II - TRUST ACCOUNT INFORMATION", f"3. Name of Trust: {m('trust_name', trust_name)}", "",
          "## SECTION III - DECLARATION FOR TRUST ACCOUNT",
          "The undersigned is (are) trustee(s) of the attached Trust for which the above-referenced account(s) was/were established.", "",
          "The names of all the trustee(s) of said Trust on the closing date were:", "",
          "| Trustee | Last 4 of Tax ID |", "| --- | --- |"]
    L += [f"| {m('trustee', t)} | {last4(t)} |" for t in trustees]
    L += ["", "8. The grantor(s)/settlor(s) of the Trust are:", "",
          "| Grantor/Settlor | Last 4 of Tax ID | Also a beneficiary? | Date of death |", "| --- | --- | --- | --- |"]
    L += [f"| {m('grantor', g['name'])} | {g['l4']} | {'Yes' if g.get('also_bene') else 'No'} | {g.get('dod', '')} |" for g in grantors]
    L += ["", "List all beneficiaries of the Trust that receive cash assets under the Trust:", ""] + bene_rows(benes)
    L += ["", "10. The undersigned has the authority under the Trust to execute this declaration and to bind the attester.",
          "11. All copies of Trust documents have been submitted to the Federal Deposit Insurance Corporation with this declaration.", ""] + ATTEST + [
          "I understand the Federal Deposit Insurance Corporation retains the right to collect any overpayment of deposit insurance made to any depositor.", "",
          PENALTY, "", f"Attesting Individual: {signed_by or trustees[0]}   Signature: /s/ {signed_by or trustees[0]}   Date Executed: {date_after(R.randint(6, 20))[0]}"]
    return L


def doc_7200_09(c, accts, grantors, benes, trust_ref=None):
    L = fdic_head("7200/09", "Declaration for Testamentary Deposit", accts, c["depositor"])
    L += ["## SECTION II - DECLARATION",
          "5. The undersigned is (are) Grantor(s) of the above account (the \"Account\") and constitute all of the persons who own all of the funds in the Account:", "",
          "| Grantor | Percentage of funds |", "| --- | --- |"]
    pct = [100] if len(grantors) == 1 else [50, 50]
    L += [f"| {m('grantor', g['name'])} | {p}% |" for g, p in zip(grantors, pct)]
    L += ["", "6. I (We) further declare that my (our) intent in establishing the Account was to provide that the funds in the Account, upon my (our) death would be owned by the beneficiaries identified below.", "",
          "7. The beneficiaries of the Account are as follows:", ""] + bene_rows(benes)
    L += ["", f"8. Written trust agreement other than the signature card: {trust_ref or 'None. The account signature card is the only instrument.'}", ""] + ATTEST + [
          "", f"Grantor: {grantors[0]['name']}   Signature: /s/ {grantors[0]['name']}   Executed on: {date_after(R.randint(5, 18))[0]}", "", PENALTY]
    return L


def doc_7200_08(c, accts, owners, missing_sig=None):
    L = fdic_head("7200/08", "Declaration for Joint Ownership Deposit", accts, c["depositor"])
    share = 100 // len(owners)
    L += ["## SECTION II - DECLARATION", "We declare that we are the owners of all of the funds in the above account (the \"Account\").",
          "We further declare that we own these funds jointly as joint tenants with right of survivorship.", "",
          "| Co-owner | Percentage of funds contributed |", "| --- | --- |"]
    L += [f"| {m('co_owner', o)} | {share}% |" for o in owners]
    L += ["", "NOTE: Percentage contributed may or may not be used by the FDIC in calculating coverage; interests are deemed equal unless the deposit account records state otherwise.",
          "Were the funds in this Account placed by a trustee, an agent, or an attorney-in-fact? No", ""] + ATTEST + [""]
    for o in owners:
        if o == missing_sig:
            L.append(f"(Co-Owner Name) {o}   (Co-Owner Signature) {m('signature_missing', 'not signed')}")
        else:
            L.append(f"(Co-Owner Name) {o}   (Co-Owner Signature) /s/ {o}")
    return L


def doc_7200_13(c, accts, custodian, principal, relation, other_acct=None):
    L = fdic_head("7200/13", "Declaration for Custodian Deposit", accts, c["depositor"])
    L += ["## SECTION II - DECLARATION",
          f"The undersigned is acting as custodian for {m('principal', principal)} (the \"Principal\"), who is my {relation}. The Principal is the owner of all the funds in the above-referenced account.",
          f"The undersigned's authority to serve as custodian derives from the attached {R.choice(['Uniform Transfers to Minors Act account agreement', 'custodial account agreement'])}.",
          "To the best knowledge of the undersigned, the Principal does not have an ownership interest in any other accounts at the above institution, except as noted here: " +
          (m('principal_other_account', f"individual savings account {other_acct}") if other_acct else "none."), ""] + ATTEST + [
          "", f"Custodian: {m('custodian', custodian)}   Signature: /s/ {custodian}", "", PENALTY]
    return L


def doc_7200_22(c, accts, agent, officer, secretary, rows, bank_balance, note=None):
    L = fdic_head("7200/22", "Declaration of Agency Account", accts, c["depositor"])
    L += ["## SECTION II - DECLARATION", f"6. The undersigned is the {R.choice(['Chief Financial Officer', 'Escrow Operations Manager', 'Controller'])} of {m('agent', agent)}.",
          "The undersigned is knowledgeable about all facts disclosed or addressed in this Declaration and supervises escrow disbursement and reconciliation.",
          f"On {CLOSE_LONG}, the organization identified above held the above account(s) at {BANK}, Alder Point, Maryland, as Agent for the persons identified on the attached Exhibit A. Exhibit A discloses each customer's ownership interest (principal) as of the date of failure.",
          "The relationship between the Agent and each customer is governed by the standard escrow instructions attached as Exhibit B. Pursuant to those instructions the Agent placed the deposits at the failed institution.",
          "The undersigned represents that the customers' deposits are not part of a trust or other business arrangement required to register under the Investment Company Act of 1940.", ""] + ATTEST + [
          "", f"Officer: {officer}   Signature: /s/ {officer}", f"Secretary or Assistant Secretary: {secretary}   Signature: /s/ {secretary}", "",
          "## SECTION III - EXHIBIT A — Customer ownership list as of the closing date", "",
          "| Bank account | Participant name and address | Last 4 of Tax ID | Amount owned (principal) |", "| --- | --- | --- | --- |"]
    for r in rows:
        L.append(f"| {accts[0]} | {m('principal', r['name'])}, {r['addr']} | {r['l4']} | {m('principal_amount', usd(r['amount']))} |")
    total = sum(r["amount"] for r in rows)
    L += [f"| | Total of Exhibit A | | {m('ledger_total', usd(total))} |", "",
          f"Bank balance of {accts[0]} at close per the institution's records: {m('bank_balance', usd(bank_balance))}."]
    if note:
        L += ["", note]
    L += ["", PENALTY]
    return L


def doc_7200_26(c, name, cats, official=None, deceased=None):
    L = ["# Federal Deposit Insurance Corporation", "# DEPOSITOR INTERVIEW", "Form 7200/26 (synthetic completed copy; completed by a fictional claims agent)", "", *PRIVACY.split("\n"), "",
         "## SECTION I - FINANCIAL INSTITUTION", f"1. Financial Institution Name: {BANK}   2. Fund Number: 90{R.randint(10, 99)}",
         f"3. Case Number: HV-{R.randint(100, 999)}   4. Depositor ID: {c['depositor']}", f"5. Depositor Name: {m('depositor', name)}", "",
         "## SECTION II - INTERVIEW", "Address and last four digits of TIN verified against the deposit account records.",
         "Account Ownership Summary Statement (AOSS) reviewed with the depositor; all listed accounts confirmed.",
         f"Accounts in REV-ITF, REV-LIV, IRR, BUS-ESC, GOV-ESC or EBP categories: {m('insurance_category', cats) if cats else 'No'}.",
         f"Are all account owners living? {'No — ' + m('owner_deceased', deceased) if deceased else 'Yes'}"]
    if official:
        L.append(f"Official items held by the depositor: {m('official_item', official)}. The official item may need to be aggregated with the depositor's other accounts.")
    else:
        L.append("Official items held by the depositor: None reported.")
    L += ["Loan with the bank: No.", "Notice of Insurance Determination process and receivership certificate for any uninsured funds explained to the depositor.",
          "", "16. Comments: " + c.get("interview_note", "Depositor will submit any outstanding declarations within ten business days."), "",
          f"17. Claims Agent: {person()} (fictional)   19. Date of Interview: {date_after(R.randint(2, 6))[0]}"]
    return L


POWERS = [
    "To retain any property received into the trust, whether or not it is of a kind that a prudent investor would acquire, for so long as the trustee considers it advisable.",
    "To open, maintain and close deposit accounts, certificates of deposit and money market accounts at any insured depository institution, including accounts titled in the name of the trust.",
    "To sell, exchange, partition or otherwise dispose of any trust asset, publicly or privately, for cash or on credit, without approval of any court.",
    "To invest and reinvest in any kind of property, real or personal, including shares of mutual funds and exchange-traded funds, without regard to diversification when the trustee reasonably believes concentration serves the trust's purposes.",
    "To borrow money for any trust purpose and to encumber trust property by mortgage, pledge or security interest.",
    "To lend money to any beneficiary on terms the trustee considers fair, with or without security.",
    "To employ and compensate attorneys, accountants, investment advisers and other agents, and to rely on their advice.",
    "To compromise, settle, release or abandon any claim in favor of or against the trust.",
    "To vote securities in person or by proxy and to participate in any reorganization, merger or recapitalization.",
    "To hold securities in nominee name or in book-entry form without disclosing the fiduciary relationship.",
    "To make divisions and distributions in cash or in kind, or partly in each, and to allocate particular assets to particular beneficiaries without regard to income tax basis.",
    "To lease trust property for terms within or extending beyond the term of the trust.",
    "To insure trust property against damage or loss and the trustee against liability with respect to third persons.",
    "To manage, improve, repair or demolish any real property and to grant easements.",
    "To deal with any digital asset or electronic account of the trust, including access to online banking credentials maintained for trust deposit accounts.",
    "To determine in a reasonable manner what is principal and what is income, consistent with applicable law.",
    "To pay taxes, assessments and expenses of administration from income or principal as the trustee determines.",
    "To execute and deliver all instruments needed to carry out any of the foregoing powers.",
    "To merge any trust created under this instrument with another trust having substantially identical terms for the same beneficiaries.",
    "To appoint an ancillary trustee in any jurisdiction where the trustee cannot or prefers not to act.",
    "To continue any closely held business interest and to participate in its management.",
    "To abandon any property the trustee considers worthless or not worth the cost of protecting.",
    "To make loans to the estate of the settlor and to purchase assets from that estate at fair market value.",
    "To renounce or disclaim any interest in property in whole or in part.",
    "To keep trust records in electronic form and to furnish accounts to beneficiaries by electronic delivery.",
]
ADMIN = [
    "No bond shall be required of any trustee named in or appointed under this instrument.",
    "A successor trustee shall have all the title, powers and discretion of the original trustee without any conveyance.",
    "Any trustee may resign by written notice delivered to the settlor, if living, and otherwise to each adult current beneficiary.",
    "The trustee shall be entitled to reasonable compensation for services and to reimbursement of expenses properly incurred.",
    "No person dealing with the trustee need inquire into the trustee's authority or see to the application of money paid to the trustee.",
    "The trustee shall account at least annually to each current beneficiary entitled to receive income.",
    "If any provision of this instrument is unenforceable, the remaining provisions shall continue in full force.",
    "Headings are for convenience only and do not affect interpretation.",
    "References to a gender include all genders, and the singular includes the plural where the context requires.",
    "This instrument may be executed in counterparts, each of which is an original.",
]
DEFS = [
    ("Settlor", "the person named in Article One who created this trust and transferred property to the trustee."),
    ("Trustee", "the trustee or co-trustees serving at any time, including any successor trustee."),
    ("Incapacity", "a determination, by two licensed physicians in writing, that a person is unable to manage financial affairs prudently."),
    ("Education", "tuition, fees, books, supplies, room and board at any accredited institution, and vocational training."),
    ("Per stirpes", "division into equal shares at the generation nearest the deceased person that has a living member, with the share of a deceased member divided among that member's descendants in the same manner."),
    ("Trust estate", "all property held by the trustee under this instrument at any time, including deposit accounts titled in the trust's name."),
    ("Independent trustee", "a trustee who is not a beneficiary and is not related or subordinate to any beneficiary within the meaning of the Internal Revenue Code."),
]


def doc_trust_agreement(c, trust_name, grantor, trustees, benes, executed, revocable=True, length="long"):
    kind = "REVOCABLE LIVING TRUST AGREEMENT" if revocable else "IRREVOCABLE TRUST AGREEMENT"
    L = [f"# {m('trust_name', trust_name)}", f"## {kind}", "",
         f"This Trust Agreement is made on {m('effective_date', executed)} by {m('grantor', grantor)}, of {addr()}, as settlor, and {', '.join(m('trustee', t) for t in trustees)}, as {'trustee' if len(trustees) == 1 else 'co-trustees'}.", "",
         "## ARTICLE ONE — CREATION OF THE TRUST",
         f"The settlor transfers to the trustee the property described in Schedule A, together with any later additions, to be held under the terms of this agreement. The trust shall be known as the {trust_name}. "
         f"Deposit accounts may be titled \"{trustees[0]}, Trustee of the {trust_name}\" or in any form that discloses the trust relationship.", ""]
    if revocable:
        L += ["## ARTICLE TWO — RIGHT TO REVOKE AND AMEND",
              "During the settlor's lifetime the settlor may revoke this trust in whole or in part, or amend any provision, by a writing signed by the settlor and delivered to the trustee. An amendment takes effect on the date stated in it, or if no date is stated, on delivery to the trustee. "
              "No amendment may increase the duties of the trustee without the trustee's written consent.", ""]
    else:
        L += ["## ARTICLE TWO — IRREVOCABILITY",
              f"This trust is {m('irrevocable', 'irrevocable')}. The settlor retains no right to alter, amend, revoke or terminate it, and no right to any income or principal.", ""]
    L += ["## ARTICLE THREE — DEFINITIONS"] + [f"{i}. \"{k}\" means {v}" for i, (k, v) in enumerate(R.sample(DEFS, k=R.randint(4, len(DEFS))), 1)] + [""]
    L += ["## ARTICLE FOUR — ADMINISTRATION DURING THE SETTLOR'S LIFETIME" if revocable else "## ARTICLE FOUR — ADMINISTRATION",
          ("The trustee shall pay to or apply for the benefit of the settlor so much of the net income and principal as the settlor directs, and during any incapacity of the settlor so much as the trustee considers advisable for the settlor's health, support and maintenance in reasonable comfort."
           if revocable else "The trustee shall hold, manage and invest the trust estate and shall distribute it only as provided in Article Five."), ""]
    primaries = [b for b in benes if b["kind"] == "Primary"]
    contingents = [b for b in benes if b["kind"] == "Contingent"]
    L += ["## ARTICLE FIVE — DISTRIBUTION " + ("ON THE SETTLOR'S DEATH" if revocable else "OF THE TRUST ESTATE"),
          ("On the death of the settlor, after payment of expenses, debts and taxes, the trustee shall distribute the remaining trust estate, outright and free of trust, in equal shares to the following primary beneficiaries:"
           if revocable else "The trustee shall distribute the trust estate in equal shares to the following beneficiaries on the termination date stated below:")]
    for i, b in enumerate(primaries, 1):
        rel = b.get("rel", "")
        L.append(f"5.{i} {m(b['tag'], b['name'])}{', ' + rel if rel else ''}.")
    if contingents:
        L.append("If any primary beneficiary does not survive the settlor, that beneficiary's share shall pass to the following contingent beneficiary or beneficiaries, in equal shares:")
        for b in contingents:
            L.append(f"- {m(b['tag'], b['name'])}{', ' + b.get('rel', '') if b.get('rel') else ''}.")
    else:
        L.append("If any primary beneficiary does not survive the settlor, that beneficiary's share shall pass to the beneficiary's descendants, per stirpes, and if none, to the other primary beneficiaries in equal shares.")
    if not revocable:
        L.append(f"Termination date: the {R.choice(['tenth', 'fifteenth', 'twentieth'])} anniversary of this agreement, or the earlier death of the last surviving individual beneficiary.")
    L += ["", "## ARTICLE SIX — TRUSTEES",
          f"{trustees[0]} shall serve as initial trustee. If {trustees[0]} ceases to serve, {person()} shall serve as successor trustee. "
          "Where two or more trustees serve, any one of them may sign checks, withdrawal slips and deposit account documents unless the trustees agree otherwise in writing.", "",
          "## ARTICLE SEVEN — TRUSTEE POWERS", "In addition to powers conferred by law, the trustee may, without court order:"]
    k = {"long": R.randint(18, len(POWERS)), "medium": R.randint(10, 14), "very_long": len(POWERS)}[length]
    L += [f"7.{i} {p}" for i, p in enumerate(R.sample(POWERS, k=k), 1)] + [""]
    L += ["## ARTICLE EIGHT — SPENDTHRIFT PROVISION",
          "No beneficiary may anticipate, assign or encumber any interest in income or principal, and no interest shall be subject to the claims of creditors or to legal process before actual receipt by the beneficiary.", "",
          "## ARTICLE NINE — ADMINISTRATIVE PROVISIONS"] + [f"9.{i} {a}" for i, a in enumerate(R.sample(ADMIN, k=R.randint(6, len(ADMIN))), 1)] + [""]
    pool = BLOCKS + (MORE_BLOCKS if length != "medium" else [])
    nblocks = {"medium": R.randint(1, 3), "long": R.randint(7, 9), "very_long": len(pool)}[length]
    art = 10
    for title, text in R.sample(pool, k=nblocks):
        L += [f"## ARTICLE {art} — {title}", text, ""]
        art += 1
    if length != "medium":
        age = R.choice([25, 30, 35])
        L += [f"## ARTICLE {art} — SEPARATE SHARES FOR YOUNGER BENEFICIARIES", MINORS.format(age=age, half=age - 5), ""]
        for b in primaries:
            L.append(f"{art}.{primaries.index(b) + 1} Any share for {b['name']} that becomes distributable before that beneficiary reaches age {age} shall be held under this article. "
                     "The trustee may consult the beneficiary's parent or guardian about the beneficiary's needs, but the trustee's determination is conclusive. "
                     "The trustee shall keep this share's deposits and investments separately accounted for, although they may be held in a common deposit account titled in the trust's name.")
        L.append("")
        art += 1
    if length == "very_long":
        for b in primaries:
            age = R.choice([25, 30, 35])
            L += [f"## ARTICLE {art} — SEPARATE TRUST FOR {b['name'].upper()}",
                  MINORS.format(age=age, half=age - 5).replace("a beneficiary who", f"{b['name']}, if that beneficiary").replace("that beneficiary", b["name"], 1), "",
                  f"The trustee of the separate trust for {b['name']} may also pay premiums on health insurance for {b['name']}, make a down payment toward a principal residence, and fund a business venture the trustee considers prudent. "
                  f"The trustee shall consider any written statement of wishes the settlor leaves concerning {b['name']}, but that statement is not binding.", ""]
            art += 1
    L += [f"## ARTICLE {art} — GOVERNING LAW", "This agreement shall be governed by the laws of the State of Maryland.", "",
          "## SCHEDULE A — INITIAL TRUST PROPERTY", f"Ten dollars cash and the deposit accounts at {BANK} titled in the name of the trust, as later funded.", ""]
    if length != "medium":
        L += ["## SCHEDULE B — INVENTORY OF ASSETS TRANSFERRED", "| Item | Description | Approximate value |", "| --- | --- | --- |"]
        kinds = ["Brokerage account", "Certificate of deposit", "Savings account", "Residence", "Vehicle", "Life insurance policy (ownership)", "Promissory note", "Membership interest", "Artwork", "Annuity contract"]
        for i in range(R.randint(10, 18)):
            kd = R.choice(kinds)
            L.append(f"| {i + 1} | {kd} {'at ' + BANK if kd in ('Certificate of deposit', 'Savings account') else 'held at a fictional custodian'}, assigned to the trustee | {usd(money(5, 400))} |")
        L += ["", "Values are the settlor's estimates on the date of transfer and are not binding on the trustee."]
    L += ["",
          "## EXECUTION", f"Settlor: /s/ {grantor}", f"Trustee: /s/ {trustees[0]}", "",
          f"State of Maryland, County of Kent. Acknowledged before me on {executed} by {grantor}. Notary Public (fictional): {person()}. My commission expires on the date shown on the seal."]
    return L


def doc_amendment(c, trust_name, original_date, grantor, new_primaries, eff_text, eff_tag="effective_date"):
    L = [f"# FIRST AMENDMENT TO THE {trust_name.upper()}", "",
         f"The undersigned settlor, {m('grantor', grantor)}, amends the {m('trust_name', trust_name)} dated {original_date} under the power reserved in Article Two of that agreement.", "",
         AMEND_RECITALS, "",
         "1. Article Five, Section 5 is deleted and replaced with the following:",
         "   \"On the death of the settlor, the trustee shall distribute the remaining trust estate in equal shares to the following primary beneficiaries:"]
    for b in new_primaries:
        L.append(f"   - {m(b['tag'], b['name'])}{', ' + b['rel'] if b.get('rel') else ''}")
    L += ["   If any primary beneficiary does not survive the settlor, that share shall pass to the other primary beneficiaries in equal shares.\"", "",
          *[f"{i}. {t}" for i, t in enumerate(R.sample(AMEND_EXTRA, k=R.randint(2, 4)), 2)], "",
          "In all other respects the trust agreement is ratified and confirmed.", "",
          f"This amendment is effective on {m(eff_tag, eff_text)}.", "",
          f"Settlor: /s/ {grantor}", f"Received by trustee on {eff_text}.", "",
          f"State of Maryland, County of Kent. Acknowledged before me on {eff_text}. Notary Public (fictional): {person()}."]
    return L


def doc_certification(c, trust_name, grantor, trustees, executed, revocable=True):
    L = [f"# CERTIFICATION OF TRUST", f"## {m('trust_name', trust_name)}", "",
         "The undersigned, being all of the currently acting trustees, certify as follows:", "",
         f"1. Existence. The trust exists and the trust instrument was executed on {m('effective_date', executed)}.",
         f"2. Settlor. The settlor of the trust is {m('grantor', grantor)}.",
         f"3. Trustees. The currently acting trustee(s): {', '.join(m('trustee', t) for t in trustees)}.",
         "4. Powers. Under the trust instrument the trustee has, among others, the power to:", *[f"   ({chr(97 + i)}) {p};" for i, p in enumerate(R.sample(CERT_POWERS, k=R.randint(5, 7)))],
         f"5. Revocability. The trust is {'revocable by the settlor alone' if revocable else 'irrevocable'}.",
         f"6. Signature authority. {'Any one trustee may act alone.' if len(trustees) > 1 else 'The sole trustee acts alone.'}",
         f"7. Trust identification number: last four digits {last4()}.",
         f"8. Title. Assets shall be titled \"{trustees[0]}, Trustee of the {trust_name} dated {executed}.\"", "",
         "The trust has not been revoked, modified or amended in any manner that would cause these representations to be incorrect. This certification is signed by all currently acting trustees.", "",
         CERT_EXCERPT, "",
         "This certification does not contain the dispositive provisions of the trust. No beneficiaries are identified.",
         "A person relying on this certification may assume without inquiry the existence of the facts it contains unless that person has actual knowledge that they are incorrect.", ""]
    L += [f"Trustee: /s/ {t}" for t in trustees]
    L += ["", f"State of Maryland, County of Kent. Acknowledged before me on {date_before(30, 400)[0]}. Notary Public (fictional): {person()}."]
    return L


def doc_pod(c, owner, accts, benes, signed, revokes=False, title=None):
    L = [f"# {BANK.upper()}", f"## {title or 'Designation of Payable on Death (POD) Beneficiary'}", "",
         f"Account holder: {m('grantor', owner)}", "Accounts for this designation:"]
    L += [f"- {m('account_number', a)}" for a in accts]
    L += ["", "Beneficiary information (beneficiaries must be individuals; if more than one beneficiary is named, funds are divided equally):", ""]
    for i, b in enumerate(benes, 1):
        L += [f"Beneficiary {i}: {m(b['tag'], b['name'])}", f"  Date of birth: {b.get('dob', '—')}   Tax ID last 4: {b.get('l4') or '—'}   Address: {addr()}"]
    L += ["", "This form revokes all prior death beneficiary designations made by the account holder for the accounts listed above." if revokes else
          "This designation is in addition to any designation previously on file unless the bank's records show otherwise.", "",
          "Terms of this designation:", *[f"- {t}" for t in R.sample(POD_TERMS, k=R.randint(4, 6))], "",
          f"Account holder signature: /s/ {owner}   Date: {m('effective_date', signed)}", "",
          f"State of Maryland, County of Kent. Signed before me on {signed}. Notary Public (fictional): {person()}. Identification: state-issued driver's license."]
    return L


def doc_signature_card(c, title, acct_no, owners, ownership, missing=None, rights="Any signer may withdraw"):
    L = [f"# {BANK.upper()} — DEPOSIT ACCOUNT SIGNATURE CARD", "",
         f"Account number: {m('account_number', acct_no)}   Account title: {m('account_title', title)}",
         f"Ownership: [{'X' if ownership == 'Individual' else ' '}] Individual  [{'X' if ownership == 'Joint' else ' '}] Joint with right of survivorship  [{'X' if ownership == 'Trust' else ' '}] Trust  [{'X' if ownership == 'Agency' else ' '}] Agency / fiduciary",
         f"Withdrawal rights: {rights}.", "", "Signers:"]
    for o in owners:
        sig = m('signature_missing', 'signature line blank') if o == missing else f"/s/ {o}"
        L.append(f"- {m('co_owner' if ownership == 'Joint' else 'owner', o)}   {sig}   Date opened: {date_before(400, 3000)[0]}")
    L += ["", "Agreement:"] + [f"- {t}" for t in R.sample(SIG_TERMS, k=R.randint(4, 6))]
    L += ["", f"Customer identification verified by: {person()} (fictional), branch {R.choice(TOWNS)}", "Taxpayer identification certification: on file (last four digits shown on the customer record only)."]
    return L


def doc_maintenance(c, keys, same, token_a, token_b, by_a, by_b, note):
    L = [f"# {BANK.upper()} — CUSTOMER MAINTENANCE RECORD", "",
         f"Customer keys reviewed: {m('customer_key', keys[0])}, {m('customer_key', keys[1])}",
         f"Identity token on file: {keys[0]} → {m('identity_token', token_a)}; {keys[1]} → {m('identity_token', token_b)}",
         f"Birth year on file: {keys[0]} → {m('birth_year', by_a)}; {keys[1]} → {m('birth_year', by_b)}", "",
         f"Determination: {m('identity_determination', 'same individual' if same else 'two distinct individuals')}. {note}", "",
         "Change log:", "| Date | Key | Field | Old value | New value | Operator |", "| --- | --- | --- | --- | --- | --- |"]
    for _ in range(R.randint(4, 7)):
        L.append(f"| {date_before(30, 2000)[0]} | {R.choice(keys)} | {R.choice(['Mailing address', 'Preferred name', 'Phone on file', 'Statement delivery', 'Email on file', 'Occupation'])} | (prior value) | (updated) | OPS-{R.randint(10, 99)} |")
    L += ["", "Screening: the matching screen compares name similarity, identity token, birth year and address. A similar name alone never combines customer keys."]
    return L


def doc_escrow_agreement(c, agent, acct_no, effective):
    L = [f"# ESCROW TRUST ACCOUNT AGREEMENT", "", f"Between {m('agent', agent)} (the \"Escrow Agent\") and {BANK} (the \"Bank\"), effective {effective}.", "",
         "## 1. Account and titling",
         f"The Bank shall maintain demand deposit account {m('account_number', acct_no)} titled \"{agent} Escrow Trust Account FBO Clients\". The title discloses that the Escrow Agent holds the funds as agent and not for its own account.", "",
         "## 2. Nature of the funds",
         f"All funds deposited are {m('agency_disclosure', 'held solely as agent for the Escrow Agent’s closing clients')}, who are the owners of the funds in their individual capacities. The Escrow Agent has no beneficial interest in the funds.", "",
         "## 3. No commingling", "Escrow trust funds shall not be commingled with the Escrow Agent's operating account or any personal account of an employee or manager.", "",
         "## 4. Records",
         f"The Escrow Agent shall maintain, {m('ordinary_course_records', 'in good faith and in the regular course of business')}, a client subledger identifying each client by name, address and taxpayer identification number and the amount held for each client.", "",
         "## 5. Reconciliation",
         "Receipts and disbursements shall be reconciled at least daily. At least monthly the Escrow Agent shall prepare a three-way reconciliation verifying the escrow trial balance, the book balance and the reconciled bank balance on all open files, and shall identify and resolve any difference within a commercially reasonable time. Reconciliations shall be performed by someone other than a person with signing authority and reviewed by management.", "",
         "## 6. Deposits and disbursements",
         "Funds received shall be deposited no later than the first banking day after receipt. Disbursements shall be made only on collected funds and in accordance with written closing instructions.", "",
         "## 7. Positive pay and transfer controls", "The Escrow Agent shall use positive pay, ACH debit blocks and international wire blocks offered by the Bank.", "",
         "## 8. Insurance disclosure",
         "The Escrow Agent acknowledges that pass-through deposit insurance depends on the Bank's records disclosing the agency relationship and on the Escrow Agent's records identifying each client's interest.", "",
         "## 9. Term", "This agreement continues until terminated by either party on thirty days' written notice.", ""]
    for i, (t, txt) in enumerate(ESCROW_EXTRA, 10):
        L += [f"## {i}. {t}", txt, ""]
    L += [
         f"Escrow Agent: /s/ {person()}, Managing Member", f"Bank: /s/ {person()}, Vice President, Treasury Services"]
    return L


def doc_trial_balance(c, agent, acct_no, rows, book, bank, note):
    L = [f"# {m('agent', agent)} — ESCROW TRIAL BALANCE AND THREE-WAY RECONCILIATION", f"Account {m('account_number', acct_no)} at {BANK}   As of: {m('closing_date', CLOSE_LONG)}", "",
         "| File | Client | Last 4 of Tax ID | Balance held |", "| --- | --- | --- | --- |"]
    for r in rows:
        L.append(f"| {r['file']} | {m('principal', r['name'])} | {r['l4']} | {m('principal_amount', usd(r['amount']))} |")
    for _ in range(R.randint(5, 12)):
        L.append(f"| F-{R.randint(10000, 99999)} | (closed file) | — | $0.00 |")
    tb = sum(r["amount"] for r in rows)
    L += ["", "Reconciliation detail:", f"- Deposits in transit: $0.00", f"- Outstanding disbursement checks: $0.00", "- Bank adjustments: none",
          "- Prior-month variance carried forward: $0.00", "", f"Escrow trial balance: {m('ledger_total', usd(tb))}", f"Book balance: {usd(book)}", f"Reconciled bank balance: {m('bank_balance', usd(bank))}",
          f"Variance (trial balance less reconciled bank balance): {m('recon_variance', usd(tb - bank))}", "", note, "",
          f"Prepared by: {person()} (reconciliation clerk)   Reviewed by: {person()} (controller)"]
    return L


# ---------------------------------------------------------------- case builders

cases, docs = [], []
doc_seq = [0]


def add_doc(case, archetype, site_category, slug, lines, edge="", ocr=False, refs=()):
    doc_seq[0] += 1
    name = f"SYNTH_{archetype}_{doc_seq[0]:03d}_{slug}.md"
    docs.append(dict(name=name, case=case["id"], archetype=archetype, site_category=site_category, lines=lines, edge=edge, ocr=ocr, refs=list(refs)))
    case["documents"].append(name)
    return name


def new_case(kind, scenario):
    c = dict(id=f"EX-{len(cases) + 1:03d}", kind=kind, scenario=scenario, depositor=dep_id(), documents=[], accounts=[], customers=[], links=[], answer=None)
    cases.append(c)
    return c


def cust(c, name, token=None, birth=""):
    key = f"C{len(c['customers']) + 1:02d}-{c['id'][3:]}"
    c["customers"].append(dict(id=key, name=name, token=token or f"T{R.randint(10000, 99999)}", birth=birth))
    return key


def account(c, title, cents, ownership, product, interest=0):
    a = acct()
    c["accounts"].append(dict(id=a, title=title, balance=cents, interest=interest, ownership=ownership, product=product))
    return a


def link(c, a, k, rel, bene="", source_file="G"):
    c["links"].append(dict(account=a, customer=k, rel_code=rel, bene_code=bene, source_file=source_file))


def money(lo, hi):
    return R.randint(lo, hi) * 100_000  # whole thousands of dollars, in cents


def bucket(owner, bal, limit):
    return dict(owner=owner, balance=bal, limit=limit, insured=min(bal, limit), uninsured=max(0, bal - limit))


def resolved(c, buckets, basis):
    c["answer"] = dict(status="resolved", buckets=buckets, pending=0, basis=basis)


def pending(c, reason, needed):
    total = sum(a["balance"] + a["interest"] for a in c["accounts"])
    c["answer"] = dict(status="pending", buckets=[], pending=total, basis=reason, evidence_needed=needed)


def family(surname):
    while True:
        n = _claim(R.choice(FIRST), surname)
        if n:
            return n


def mk_benes(n, tag="beneficiary_primary", kind="Primary", surname=None):
    out = []
    for _ in range(n):
        nm = family(surname) if surname and R.random() < 0.65 else person()
        out.append(dict(name=nm, tag=tag, kind=kind, l4=last4(nm), rel=R.choice(["daughter", "son", "niece", "nephew", "grandchild", "sibling", "friend", ""]),
                 dob=f"{R.randint(1,12):02d}/{R.randint(1,28):02d}/{R.randint(1960, 2008)}"))
    return out



def trust_case(variant):
    grantor = person()
    trust_name = f"{grantor.split()[-1]} Family Living Trust"
    trustees = [grantor] if R.random() < 0.7 else [grantor, person()]
    executed, _ = date_before(700, 4000)
    n = R.randint(2, 4)
    sur = grantor.split()[-1]
    benes = mk_benes(n, surname=sur)
    edge, scen = "", ""
    c = new_case("trust", "")
    g = cust(c, grantor, birth=str(R.randint(1940, 1975)))
    bks = {b["name"]: cust(c, b["name"]) for b in benes}
    a1 = account(c, f"{trustees[0]}, Trustee of the {trust_name}", money(250, 900), "REV", "Trust savings")
    accts = [a1]
    link(c, a1, g, "PRI")
    count_names = [b["name"] for b in benes]
    pod_doc = None
    if variant == "join_gap":
        a2 = account(c, f"{grantor} POD", money(100, 400), "REV", "POD certificate")
        accts.append(a2)
        link(c, a2, g, "PRI")
        for b in benes:
            link(c, a2, bks[b["name"]], "BNF", "P")
        for b in benes[:-1]:
            link(c, a1, bks[b["name"]], "BNF", "R")
        scen = f"Bank join for {a1} omits {benes[-1]['name']}; the trust agreement and declaration name all {n} beneficiaries, who also appear on the POD account."
        edge = "beneficiary on document missing from Appendix G join"
    elif variant == "amended":
        for b in benes:
            link(c, a1, bks[b["name"]], "BNF", "R")
        added = mk_benes(1, surname=sur)
        removed = benes[0]
        new_set = benes[1:] + added
        for b in added:
            bks[b["name"]] = cust(c, b["name"])
        count_names = [b["name"] for b in new_set]
        scen = f"A first amendment before closing replaces {removed['name']} with {added[0]['name']}; the bank join still lists the original beneficiaries."
        edge = "amendment supersedes original dispositive article"
    elif variant == "amend_after_close":
        for b in benes:
            link(c, a1, bks[b["name"]], "BNF", "R")
        added = mk_benes(2, surname=sur)
        scen = "An amendment adding two beneficiaries is dated after the closing date and does not change coverage at failure."
        edge = "amendment effective after closing date"
    elif variant == "contingent":
        cont = mk_benes(2, tag="beneficiary_contingent", kind="Contingent", surname=sur)
        for b in cont:
            bks[b["name"]] = cust(c, b["name"])
        benes = benes + cont
        for b in benes:
            link(c, a1, bks[b["name"]], "BNF", "R")
        scen = "Two contingent beneficiaries are named and coded BNF in the join; only living primary beneficiaries count."
        edge = "contingent beneficiaries coded as beneficiaries"
    elif variant == "over_five":
        extra = mk_benes(6 - n + R.randint(0, 2), surname=sur)
        for b in extra:
            bks[b["name"]] = cust(c, b["name"])
        benes = benes + extra
        count_names = [b["name"] for b in benes]
        c["accounts"][0]["balance"] = money(1400, 2100)
        for b in benes:
            link(c, a1, bks[b["name"]], "BNF", "R")
        scen = f"{len(benes)} primary beneficiaries; coverage is capped at five per owner."
        edge = "more than five beneficiaries"
    elif variant == "grantor_bene":
        for b in benes:
            link(c, a1, bks[b["name"]], "BNF", "R")
        link(c, a1, g, "BNF", "R")
        scen = "The settlor is coded as a beneficiary in the join and listed on the declaration; the settlor is not counted."
        edge = "grantor listed as beneficiary"
    elif variant == "deceased_primary":
        benes[0]["living"] = False
        benes[0]["tag"] = "beneficiary_deceased"
        for b in benes:
            link(c, a1, bks[b["name"]], "BNF", "R")
        scen = f"Primary beneficiary {benes[0]['name']} died before the closing date. The agreement passes a deceased beneficiary's share to descendants per stirpes, who are not identified."
        edge = "primary beneficiary deceased; substitute takers unidentified"
    elif variant == "cert_only":
        for b in benes:
            link(c, a1, bks[b["name"]], "BNF", "R")
        scen = "Only a certification of trust was delivered. It omits the dispositive provisions, so beneficiaries cannot be verified."
        edge = "certification of trust without dispositive provisions"
    c["scenario"] = scen
    bal = sum(a["balance"] for a in c["accounts"])
    dep_name = grantor
    # documents
    if variant == "cert_only":
        add_doc(c, "certification_of_trust", "Depositor attachments", "cert-" + grantor.split()[-1].lower(), doc_certification(c, trust_name, grantor, trustees, executed), edge)
        add_doc(c, "fdic_trust_account_declaration", "FDIC claimant declarations", "trust-decl-" + grantor.split()[-1].lower(),
                doc_7200_27(c, trust_name, accts, trustees, [dict(name=grantor, l4=last4(grantor))], benes), edge)
        pending(c, "Certification of trust omits dispositive provisions; beneficiaries and eligibility cannot be verified.", "Complete trust agreement, including all amendments in effect on the closing date.")
        return c
    length = R.choice(["long", "long", "medium", "very_long", "very_long"]) if variant != "over_five" else "very_long"
    ta = add_doc(c, "revocable_trust_agreement", "Depositor attachments", "trust-" + grantor.split()[-1].lower(),
                 doc_trust_agreement(c, trust_name, grantor, trustees, benes if variant != "amended" else benes, executed, length=length), edge)
    decl_benes = benes
    if variant == "amended":
        eff, _ = date_before(40, 300)
        add_doc(c, "trust_amendment", "Depositor attachments", "amend-" + grantor.split()[-1].lower(),
                doc_amendment(c, trust_name, executed, grantor, new_set, eff), edge, refs=[ta])
        decl_benes = new_set
    if variant == "amend_after_close":
        eff, _ = date_after(R.randint(3, 20))
        add_doc(c, "trust_amendment", "Depositor attachments", "amend-late-" + grantor.split()[-1].lower(),
                doc_amendment(c, trust_name, executed, grantor, benes + added, eff, eff_tag="effective_date_after_close"), edge, refs=[ta])
    grantors = [dict(name=grantor, l4=last4(grantor), also_bene=(variant == "grantor_bene"))]
    if variant == "grantor_bene":
        decl_benes = benes + [dict(name=grantor, tag="grantor_as_beneficiary", kind="Primary", l4=grantors[0]["l4"])]
    add_doc(c, "fdic_trust_account_declaration", "FDIC claimant declarations", "trust-decl-" + grantor.split()[-1].lower(),
            doc_7200_27(c, trust_name, [a1], trustees, grantors, decl_benes), edge, refs=[ta])
    if variant == "join_gap":
        pod_benes = [dict(b, tag="beneficiary_primary") for b in benes]
        add_doc(c, "pod_beneficiary_designation", "Bank account records", "pod-" + grantor.split()[-1].lower(),
                doc_pod(c, grantor, [accts[1]], pod_benes, date_before(200, 1500)[0], revokes=True), edge)
        add_doc(c, "fdic_testamentary_declaration", "FDIC claimant declarations", "pod-decl-" + grantor.split()[-1].lower(),
                doc_7200_09(c, [accts[1]], [dict(name=grantor)], benes), edge)
    if variant == "deceased_primary":
        pending(c, "A primary beneficiary predeceased the owner and the per stirpes takers are not identified; eligible beneficiaries cannot be counted.", "Death certificate and identification of the deceased beneficiary's descendants, if any.")
        return c
    n_elig = len(set(count_names))
    resolved(c, [bucket(f"{grantor} · {n_elig} eligible beneficiaries", bal, LIMIT * min(n_elig, 5))],
             f"12 CFR 330.10: {n_elig} unique eligible primary beneficiaries across the owner's trust accounts at this institution.")
    c["answer"]["eligible_beneficiaries"] = sorted(set(count_names))
    return c


IRR_SEQ = iter([False, True])


def irrevocable_case():
    c = new_case("irrevocable_trust", "")
    grantor, trustee = person(), person()
    trust_name = f"{grantor.split()[-1]} Education Trust"
    executed, _ = date_before(900, 3000)
    ind = mk_benes(R.randint(1, 2))
    recognized = next(IRR_SEQ, True)
    ch_name, ch_ok = R.choice(CHARITIES[:2]) if recognized else CHARITIES[2]
    ch = dict(name=ch_name, tag="beneficiary_charity" if ch_ok else "beneficiary_charity_unrecognized", kind="Primary", charity=True, irs=ch_ok)
    benes = ind + [ch]
    g = cust(c, grantor)
    t = cust(c, trustee)
    a = account(c, f"{trustee}, Trustee of the {trust_name}", money(400, 1100), "IRR", "Trust money market")
    link(c, a, t, "TTE")
    link(c, a, g, "PRI")
    for b in benes:
        link(c, a, cust(c, b["name"]), "BNF", "T")
    edge = "charity beneficiary not IRS-recognized" if not ch_ok else "charitable beneficiary"
    c["scenario"] = f"Irrevocable trust with {len(ind)} individual beneficiar{'y' if len(ind) == 1 else 'ies'} and {ch_name} ({'IRS-recognized' if ch_ok else 'not recognized by the IRS at failure'})."
    ta = add_doc(c, "irrevocable_trust_agreement", "Depositor attachments", "irr-" + grantor.split()[-1].lower(),
                 doc_trust_agreement(c, trust_name, grantor, [trustee], benes, executed, revocable=False, length="long"), edge)
    add_doc(c, "fdic_trust_account_declaration", "FDIC claimant declarations", "irr-decl-" + grantor.split()[-1].lower(),
            doc_7200_27(c, trust_name, [a], [trustee], [dict(name=grantor, l4=last4(grantor))], benes), edge, refs=[ta])
    n = len(ind) + (1 if ch_ok else 0)
    bal = c["accounts"][0]["balance"]
    resolved(c, [bucket(f"{grantor} · {n} eligible beneficiaries", bal, LIMIT * min(n, 5))],
             f"12 CFR 330.10: {n} eligible beneficiaries (individuals living at failure{' and an IRS-recognized charity' if ch_ok else '; the unrecognized charity is not counted'}).")
    c["answer"]["eligible_beneficiaries"] = sorted([b["name"] for b in ind] + ([ch_name] if ch_ok else []))
    return c


def joint_case(variant):
    c = new_case("joint", "")
    k = 3 if variant == "three" else 2
    owners = [person() for _ in range(k)]
    keys = [cust(c, o) for o in owners]
    accts = []
    for prod in (["Joint checking", "Joint certificate"] if variant != "three" else ["Joint money market"]):
        a = account(c, " and ".join(owners), money(70, 210) * k, "JNT", prod)
        accts.append(a)
        for kk in keys:
            link(c, a, kk, "PRI")
    missing = owners[1] if variant == "missing_sig" else None
    edge = {"missing_sig": "co-owner signature missing on card and declaration", "three": "three co-owners", "qualifying": ""}[variant]
    c["scenario"] = {"missing_sig": f"{owners[1]} did not sign the signature card for {accts[0]} or the declaration.",
                     "three": "Three natural-person co-owners with equal withdrawal rights.", "qualifying": "Two co-owners with signed cards and equal rights across two joint accounts."}[variant]
    scanned = R.random() < 0.6
    for a in accts:
        add_doc(c, "signature_card", "Bank account records", "sigcard-" + a.lower(),
                doc_signature_card(c, " and ".join(owners), a, owners, "Joint", missing=missing if a == accts[0] else None,
                                   rights="Each co-owner has equal and unrestricted withdrawal rights"), edge + ("; scanned with OCR noise" if scanned else ""), ocr=scanned)
    add_doc(c, "fdic_joint_declaration", "FDIC claimant declarations", "joint-decl-" + owners[0].split()[-1].lower(), doc_7200_08(c, accts, owners, missing_sig=missing), edge)
    total = sum(a["balance"] for a in c["accounts"])
    if variant == "missing_sig":
        pending(c, "Qualifying joint account requires each co-owner's signature or equivalent evidence of co-ownership; one is missing.", "Signed signature card or other account records establishing co-ownership.")
        return c
    share = total // k
    resolved(c, [bucket(o, share, LIMIT) for o in owners], f"12 CFR 330.9: equal shares of {usd(total)} across all joint accounts of the same co-owners.")
    return c


def agency_case(variant):
    c = new_case("pass_through", "")
    agent = AGENTS[len([x for x in cases if x["kind"] == "pass_through"]) % len(AGENTS)]
    ak = cust(c, agent)
    n = R.randint(3, 6)
    names = [person() for _ in range(n)]
    rows = [dict(name=nm, addr=addr(), l4=last4(nm), amount=money(40, 300), file=f"F-{R.randint(10000, 99999)}") for nm in names]
    bank = sum(r["amount"] for r in rows)
    a = account(c, f"{agent} Escrow Trust Account FBO Clients", bank, "BUS", "Escrow demand deposit")
    link(c, a, ak, "AGT")
    principal_keys = {}
    direct = None
    if variant in ("reconciles_direct",):
        r0 = rows[0]
        r0["amount"] = money(180, 240)
        bank = sum(r["amount"] for r in rows)
        c["accounts"][0]["balance"] = bank
        k0 = principal_keys.setdefault(r0["name"], cust(c, r0["name"]))
        direct = account(c, r0["name"], money(60, 140), "SGL", "Individual savings")
        link(c, direct, k0, "PRI")
    edge, note = "", None
    if variant == "ledger_short":
        gap = money(15, 60)
        c["accounts"][0]["balance"] = bank + gap
        bank = bank + gap
        edge = "Exhibit A total does not equal bank balance"
    if variant == "recon_variance":
        edge = "three-way reconciliation variance"
    c["scenario"] = {"reconciles_direct": f"Exhibit A reconciles to the bank balance; {rows[0]['name']} also holds a direct savings account.",
                     "reconciles": "Exhibit A reconciles to the bank balance; no principal holds other deposits.",
                     "ledger_short": "Exhibit A principals sum to less than the bank balance; unallocated funds remain.",
                     "recon_variance": "Escrow trial balance and reconciled bank balance disagree; client allocations are unreliable."}[variant]
    for r in rows:
        principal_keys[r["name"]] = principal_keys.get(r["name"]) or cust(c, r["name"])
        link(c, a, principal_keys[r["name"]], "PRI", source_file="I")
    officer, sec = person(), person()
    ea = add_doc(c, "escrow_agreement", "Depositor attachments", "escrow-agmt-" + a.lower(), doc_escrow_agreement(c, agent, a, date_before(500, 2500)[0]), edge)
    if variant == "recon_variance":
        tb_rows = [dict(r) for r in rows]
        tb_rows[-1]["amount"] += money(10, 40)
        add_doc(c, "escrow_trial_balance", "Depositor attachments", "trial-balance-" + a.lower(),
                doc_trial_balance(c, agent, a, tb_rows, bank, bank, "Variance under investigation; one file appears to include a wire returned before close."), edge, refs=[ea])
    else:
        add_doc(c, "escrow_trial_balance", "Depositor attachments", "trial-balance-" + a.lower(),
                doc_trial_balance(c, agent, a, rows, sum(r["amount"] for r in rows), c["accounts"][0]["balance"],
                                  "Reconciled; no unresolved items." if variant != "ledger_short" else "Difference not yet identified."), edge, refs=[ea])
    add_doc(c, "fdic_agency_declaration", "FDIC claimant declarations", "agency-decl-" + a.lower(),
            doc_7200_22(c, [a], agent, officer, sec, rows, c["accounts"][0]["balance"]), edge, refs=[ea])
    if variant in ("ledger_short", "recon_variance"):
        pending(c, "Principal allocations do not reconcile to the closing balance; pass-through coverage cannot be allocated.", "As-of-close client subledger that reconciles to the bank balance.")
        return c
    amounts = {r["name"]: r["amount"] for r in rows}
    if direct:
        amounts[rows[0]["name"]] += c["accounts"][1]["balance"]
    resolved(c, [bucket(k, v, LIMIT) for k, v in amounts.items()],
             "12 CFR 330.5 and 330.7: agency disclosed in the account title; principal interests from records kept in the ordinary course; each principal's share aggregated with single-ownership deposits.")
    return c


def custodian_case():
    c = new_case("custodian", "")
    custodian, principal = person(), person()
    kc, kp = cust(c, custodian), cust(c, principal)
    a = account(c, f"{custodian} as custodian for {principal} UTMA", money(90, 200), "SGL", "Custodial savings")
    link(c, a, kc, "CUS")
    link(c, a, kp, "PRI")
    other = account(c, principal, money(80, 200), "SGL", "Individual savings")
    link(c, other, kp, "PRI")
    c["scenario"] = "Custodial account aggregated with the minor principal's own savings account, disclosed on the custodian declaration."
    add_doc(c, "fdic_custodian_declaration", "FDIC claimant declarations", "custodian-decl-" + a.lower(), doc_7200_13(c, [a], custodian, principal, R.choice(["daughter", "son", "grandchild"]), other_acct=other),
            "principal's other account disclosed on declaration")
    bal = sum(x["balance"] for x in c["accounts"])
    resolved(c, [bucket(principal, bal, LIMIT)], "12 CFR 330.7: custodial funds are insured as the principal's single-ownership deposits and aggregated with the principal's other single accounts.")
    return c


def pod_case(variant):
    c = new_case("pod", "")
    owner = person()
    ko = cust(c, owner)
    a = account(c, f"{owner} POD", money(300, 800), "REV", "POD certificate")
    link(c, a, ko, "PRI")
    old = mk_benes(R.randint(1, 2))
    new = mk_benes(R.randint(2, 3))
    edge = ""
    if variant == "revoked":
        for b in old:
            link(c, a, cust(c, b["name"]), "BNF", "P")
        old_tagged = [dict(b, tag="beneficiary_revoked") for b in old]
        d_old = add_doc(c, "pod_beneficiary_designation", "Bank account records", "pod-old-" + a.lower(), doc_pod(c, owner, [a], old_tagged, date_before(1500, 2500)[0]), "earlier designation later revoked")
        d_new = add_doc(c, "pod_beneficiary_designation", "Bank account records", "pod-new-" + a.lower(), doc_pod(c, owner, [a], new, date_before(60, 400)[0], revokes=True), "later designation revokes earlier one", refs=[d_old])
        c["scenario"] = "A later POD designation revokes the earlier one; the bank join still carries the revoked beneficiaries."
        add_doc(c, "fdic_testamentary_declaration", "FDIC claimant declarations", "pod-decl-" + a.lower(), doc_7200_09(c, [a], [dict(name=owner)], new), "", refs=[d_new])
        n = len(new)
        resolved(c, [bucket(f"{owner} · {n} eligible beneficiaries", c['accounts'][0]['balance'], LIMIT * min(n, 5))], f"12 CFR 330.10: the latest designation names {n} living beneficiaries.")
        c["answer"]["eligible_beneficiaries"] = sorted(b["name"] for b in new)
    else:
        trust_b = dict(name=f"{person().split()[-1]} Family Trust", tag="beneficiary_invalid_trust", kind="Primary", l4="N/A")
        benes = new[:1] + [trust_b]
        link(c, a, cust(c, new[0]["name"]), "BNF", "P")
        add_doc(c, "pod_beneficiary_designation", "Bank account records", "pod-" + a.lower(), doc_pod(c, owner, [a], benes, date_before(100, 900)[0], revokes=True),
                "POD names a trust although the form allows individuals only")
        c["scenario"] = "The POD designation names an individual and a trust, although the bank form allows only individuals."
        pending(c, "Designation names a trust as POD beneficiary contrary to the account terms; the eligible beneficiary set needs specialist review.", "Bank's acceptance record for the designation, or the trust instrument if the trust is treated as beneficiary.")
    return c


def identity_case(same):
    c = new_case("identity", "")
    while True:
        first, surname = R.choice(FIRST), R.choice(LAST)
        if (first, surname) not in used_pairs:
            break
    used_pairs.add((first, surname))
    n1 = f"{first} {surname}"
    n2 = (f"{first[:3]} {surname}" if same else f"{first} {surname[:-1] + ('e' if surname[-1] != 'e' else 'a')}")
    used_names.update([n1, n2])
    tok = f"T{R.randint(10000, 99999)}"
    by = str(R.randint(1950, 1990))
    k1 = cust(c, n1, tok, by)
    k2 = cust(c, n2, tok if same else f"T{R.randint(10000, 99999)}", by if same else str(int(by) + R.randint(8, 25)))
    a1 = account(c, n1, money(170, 220) if same else money(80, 220), "SGL", "Checking", interest=R.randint(100, 2500))
    a2 = account(c, n2, money(110, 200) if same else money(60, 200), "SGL", "Savings")
    link(c, a1, k1, "PRI")
    link(c, a2, k2, "PRI")
    t1, t2 = c["customers"][0], c["customers"][1]
    note = ("Customer requested a preferred name; both keys verified to one individual." if same else "Similar names flagged by the matching screen. Verified identifiers differ; the institution confirms two individuals.")
    add_doc(c, "customer_maintenance_record", "Bank account records", ("alias-" if same else "collision-") + a1.lower(),
            doc_maintenance(c, [k1, k2], same, t1["token"], t2["token"], t1["birth"], t2["birth"], note), "alias with matching identifiers" if same else "near-name collision with conflicting identifiers")
    c["scenario"] = "Two customer keys for one person." if same else "Two similar names that are different people."
    b1 = c["accounts"][0]["balance"] + c["accounts"][0]["interest"]
    b2 = c["accounts"][1]["balance"]
    if same:
        resolved(c, [bucket(n1, b1 + b2, LIMIT)], "12 CFR 330.6: one individual; single-ownership deposits aggregated, including accrued interest.")
    else:
        resolved(c, [bucket(n1, b1, LIMIT), bucket(n2, b2, LIMIT)], "12 CFR 330.6: two individuals; no aggregation.")
    return c


def interview_case():
    c = new_case("single_official_item", "")
    owner = person()
    k = cust(c, owner)
    a = account(c, owner, money(150, 230), "SGL", "Checking")
    link(c, a, k, "PRI")
    chk = money(40, 90)
    c["official_items"] = [dict(kind="cashier's check", amount=chk, payee=owner)]
    c["interview_note"] = f"Depositor holds an uncashed cashier's check for {usd(chk)} payable to the depositor, purchased before the closing date."
    c["scenario"] = "Depositor interview discloses an official item payable to the depositor that is aggregated with the single-ownership account."
    add_doc(c, "signature_card", "Bank account records", "sigcard-" + a.lower(), doc_signature_card(c, owner, a, [owner], "Individual", rights="Owner only"), "")
    add_doc(c, "fdic_depositor_interview", "FDIC claims agent forms", "interview-" + a.lower(), doc_7200_26(c, owner, None, official=f"cashier's check, {usd(chk)}"), "official item to aggregate")
    bal = c["accounts"][0]["balance"] + chk
    resolved(c, [bucket(owner, bal, LIMIT)], "12 CFR 330.6: official item payable to the depositor aggregated with the depositor's single-ownership account.")
    return c


def deceased_owner_interview():
    c = new_case("deceased_owner", "")
    owner = person()
    k = cust(c, owner)
    a = account(c, owner, money(260, 400), "SGL", "Savings")
    link(c, a, k, "PRI")
    dod, _ = date_before(20, 120)
    c["interview_note"] = "Executor reports the owner died before the closing date; letters testamentary to follow."
    c["scenario"] = "Single-ownership account of an owner who died before failure, reported at interview by the executor."
    add_doc(c, "fdic_depositor_interview", "FDIC claims agent forms", "interview-" + a.lower(), doc_7200_26(c, owner, None, deceased=f"{owner}, date of death {dod}"), "owner deceased before closing")
    add_doc(c, "signature_card", "Bank account records", "sigcard-" + a.lower(), doc_signature_card(c, owner, a, [owner], "Individual", rights="Owner only"), "owner deceased", ocr=True)
    bal = c["accounts"][0]["balance"]
    resolved(c, [bucket(f"Estate of {owner}", bal, LIMIT)], "12 CFR 330.3(j) and 330.6: funds of a deceased owner are insured as the decedent's single-ownership deposits.")
    return c


# ---------------------------------------------------------------- plan of cases

for v in ["join_gap", "join_gap", "amended", "amended", "amend_after_close", "contingent", "over_five", "grantor_bene", "deceased_primary", "cert_only", "cert_only"]:
    trust_case(v)
irrevocable_case()
irrevocable_case()
for v in ["qualifying", "missing_sig", "three"]:
    joint_case(v)
for v in ["reconciles_direct", "reconciles", "ledger_short", "recon_variance"]:
    agency_case(v)
custodian_case()
custodian_case()
pod_case("revoked")
pod_case("invalid_trust")
identity_case(True)
identity_case(False)
interview_case()
deceased_owner_interview()

# ---------------------------------------------------------------- render, derive, write

BANDS = [("micro", 0, 300), ("short", 300, 1200), ("medium", 1200, 4000), ("long", 4000, 12000), ("very_long", 12000, 10**9)]


def band(n):
    return next(b for b, lo, hi in BANDS if lo <= n < hi)


OCR_SWAP = [("rn", "m"), ("l", "1"), ("O", "0"), ("e", "c"), ("S", "5")]


def ocrize(text):
    out = []
    for i, ch in enumerate(text):
        if ch.isalpha() and R.random() < 0.035:
            for a, b in OCR_SWAP:
                if ch == a:
                    ch = b
                    break
        out.append(ch)
    return "".join(out)


def derive(master, ocr):
    clean, ann, pos = [], [], 0
    for mt in MARK.finditer(master):
        chunk = master[pos:mt.start()]
        clean.append(ocrize(chunk) if ocr else chunk)
        start = sum(len(x) for x in clean)
        clean.append(mt.group(2))
        ann.append(dict(type=mt.group(1), text=mt.group(2), start=start, end=start + len(mt.group(2))))
        pos = mt.end()
    tail = master[pos:]
    clean.append(ocrize(tail) if ocr else tail)
    return "".join(clean), ann


for d in ("master", "clean", "annotations"):
    (OUT / d).mkdir(parents=True, exist_ok=True)

manifest = []
for d in docs:
    body = "\n".join(d["lines"])
    front = ["---", f"archetype: {d['archetype']}", f"site_category: {d['site_category']}", f"case: {d['case']}", f"edge_case: \"{d['edge']}\"",
             f"references: [{', '.join(d['refs'])}]", f"institution: {BANK_FULL}", f"closing_date: {CLOSE}", "---", ""]
    master = BANNER + "\n" + "\n".join(front) + body + "\n\n" + FOOTER + "\n"
    (OUT / "master" / d["name"]).write_text(master)
    clean, ann = derive(master, d["ocr"])
    for a in ann:
        assert clean[a["start"]:a["end"]] == a["text"], (d["name"], a)
    (OUT / "clean" / d["name"]).write_text(clean)
    (OUT / "annotations" / (d["name"][:-3] + ".json")).write_text(json.dumps(dict(document=d["name"], case=d["case"], ocr_noise=d["ocr"], annotations=ann), indent=1) + "\n")
    words = len(re.findall(r"[A-Za-z0-9'’\-]+", clean))
    d["words"], d["band"] = words, band(words)
    manifest.append(dict(filename=d["name"], archetype=d["archetype"], site_category=d["site_category"], length_band=d["band"], word_count=words,
                         edge_case=d["edge"], references=";".join(d["refs"]), case=d["case"], ocr_noise=d["ocr"]))

with open(OUT / "manifest.csv", "w", newline="") as f:
    w = csv.DictWriter(f, fieldnames=list(manifest[0]))
    w.writeheader()
    w.writerows(manifest)

answer = []
for c in cases:
    tot = sum(a["balance"] + a["interest"] for a in c["accounts"]) + sum(o["amount"] for o in c.get("official_items", []))
    ins = sum(b["insured"] for b in c["answer"]["buckets"])
    unins = sum(b["uninsured"] for b in c["answer"]["buckets"])
    assert ins + unins + c["answer"]["pending"] == tot, (c["id"], tot, ins, unins, c["answer"])
    answer.append({k: v for k, v in c.items() if k not in ("depositor",)} | dict(total=tot))
(OUT / "cases.json").write_text(json.dumps(dict(institution=BANK_FULL, closing_date=CLOSE, limit_cents=LIMIT,
                                                 note="Synthetic. Accounts, customers and join rows use proposed Part 360 Appendix C/F/G codes. Answers computed from the case specification.",
                                                 cases=answer), indent=1) + "\n")

with open(OUT / "generation_plan.md", "w") as f:
    f.write("# Generation plan (executed)\n\nGates waived at the user's request; plan written from the case specification that drove generation.\n\n")
    f.write("| # | filename | archetype | site_category | length band | case | edge case |\n|---|---|---|---|---|---|---|\n")
    for i, d in enumerate(docs, 1):
        f.write(f"| {i} | {d['name']} | {d['archetype']} | {d['site_category']} | {d['band']} | {d['case']} | {d['edge']} |\n")

print(f"{len(cases)} cases, {len(docs)} documents")
from collections import Counter
print(Counter(d["archetype"] for d in docs))
print(Counter(d["band"] for d in docs))
