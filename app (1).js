// ZEE UNBAN SYSTEM — front-end starter.
// API checks, authentication, cooldowns and email sending must be implemented server-side.
const tabs = document.querySelectorAll(".zone-tab");
const panels = document.querySelectorAll(".panel");

tabs.forEach(tab => {
  tab.addEventListener("click", () => {
    tabs.forEach(item => item.classList.remove("active"));
    panels.forEach(panel => panel.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.panel).classList.add("active");
  });
});

document.querySelectorAll("[data-open]").forEach(button => {
  button.addEventListener("click", () => {
    const target = document.getElementById(button.dataset.open);
    target.scrollIntoView({ behavior: "smooth", block: "center" });
    target.querySelector("input,textarea")?.focus({ preventScroll: true });
  });
});

document.getElementById("check-button").addEventListener("click", async () => {
  const phone = document.getElementById("phone").value.trim();
  const button = document.getElementById("check-button");
  const result = document.getElementById("check-result");

  if (!phone) {
    result.textContent = "ENTER A PHONE NUMBER FIRST.";
    return;
  }

  button.disabled = true;
  button.textContent = "CHECKING...";
  result.textContent = "CONTACTING THE STATUS PROVIDER...";

  try {
    const response = await fetch("/api/check", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ number: phone })
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      result.textContent = data.error || `CHECK FAILED (HTTP ${response.status}).`;
      return;
    }

    if (typeof data.banned !== "boolean") {
      result.textContent = "STATUS UNKNOWN — THE PROVIDER DID NOT RETURN A VALID RESULT.";
      return;
    }

    result.textContent = data.banned
      ? `STATUS: BANNED${data.reason ? " — " + data.reason : ""}`
      : "STATUS: ALIVE — THE PROVIDER DID NOT REPORT A BAN.";
  } catch (error) {
    result.textContent = "CONNECTION ERROR. PLEASE TRY AGAIN LATER.";
  } finally {
    button.disabled = false;
    button.textContent = "CHECK NUMBER";
  }
});

document.getElementById("prepare-report").addEventListener("click", () => {
  const account = document.getElementById("report-account").value.trim();
  const reason = document.getElementById("report-reason").value.trim();
  const result = document.getElementById("report-result");
  if (!account || !reason) {
    result.textContent = "ENTER AN ACCOUNT IDENTIFIER AND A FACTUAL REASON.";
    return;
  }
  result.textContent = "REPORT DETAILS READY FOR REVIEW. Connect the official platform submission workflow on the server before sending.";
});

document.getElementById("prepare-appeal").addEventListener("click", () => {
  const number = document.getElementById("appeal-number").value.trim();
  const email = document.getElementById("appeal-email").value.trim();
  const details = document.getElementById("appeal-details").value.trim();
  const result = document.getElementById("appeal-result");
  if (!number || !email || !details) {
    result.textContent = "COMPLETE ALL APPEAL FIELDS FIRST.";
    return;
  }
  result.textContent = "APPEAL DETAILS READY. Secure email authentication must be configured before sending.";
});
