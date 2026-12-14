(function () {
  function showFeedback(box, type, message) {
    if (!box) return;
    box.className = `form-feedback is-visible ${type}`;
    box.textContent = message;
  }

  function validateEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  function validatePhone(value) {
    return /^[+0-9\s()-]{7,20}$/.test(value);
  }

  function getScriptUrl() {
    const cfg = window.VA_CONFIG || {};
    return String(cfg.GOOGLE_SCRIPT_URL || "").trim();
  }

  function readEnquiryFields(form) {
    const data = new FormData(form);
    return {
      name: String(data.get("fullName") || "").trim(),
      email: String(data.get("email") || "").trim(),
      phone: String(data.get("phone") || "").trim(),
      country: String(data.get("country") || "").trim(),
      service: String(data.get("service") || "").trim(),
      message: String(data.get("message") || "").trim(),
      source: String(data.get("source") || form.getAttribute("data-source") || "Website").trim()
    };
  }

  function validateEnquiry(fields, feedback) {
    if (!fields.name || !fields.email || !fields.phone || !fields.country || !fields.service || !fields.message) {
      showFeedback(feedback, "error", "Please complete all required fields.");
      return false;
    }
    if (!validateEmail(fields.email)) {
      showFeedback(feedback, "error", "Please enter a valid email address.");
      return false;
    }
    if (!validatePhone(fields.phone)) {
      showFeedback(feedback, "error", "Please enter a valid phone number.");
      return false;
    }
    return true;
  }

  async function submitToGoogleSheet(fields) {
    const url = getScriptUrl();
    if (!url) {
      return {
        ok: false,
        setupRequired: true,
        error: "Google Sheet connection is not configured yet."
      };
    }

    // text/plain avoids a CORS preflight with Apps Script web apps
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(fields),
      redirect: "follow"
    });

    let result = null;
    try {
      result = await response.json();
    } catch (_) {
      result = null;
    }

    if (result && result.ok) {
      return { ok: true, sheet: result.sheet, sno: result.sno };
    }

    return {
      ok: false,
      error: (result && result.error) || "Could not save enquiry. Please try again or call 044-25580544."
    };
  }

  function setSubmitting(form, isSubmitting) {
    const btn = form.querySelector('[type="submit"]');
    if (!btn) return;
    if (isSubmitting) {
      btn.dataset.originalText = btn.textContent;
      btn.disabled = true;
      btn.textContent = "Submitting…";
    } else {
      btn.disabled = false;
      btn.textContent = btn.dataset.originalText || "Submit Enquiry";
    }
  }

  function bindEnquiryForm(form) {
    if (!form || form.dataset.enquiryBound === "1") return;
    form.dataset.enquiryBound = "1";

    const feedback = form.querySelector(".form-feedback") || document.getElementById("formFeedback");

    form.addEventListener("submit", async (event) => {
      event.preventDefault();

      const fields = readEnquiryFields(form);
      if (!validateEnquiry(fields, feedback)) return;

      setSubmitting(form, true);
      showFeedback(feedback, "success", "Sending your enquiry…");

      try {
        const result = await submitToGoogleSheet(fields);

        if (result.setupRequired) {
          showFeedback(
            feedback,
            "error",
            "Enquiry form is not connected to Google Sheets yet. Please email infovajobs@gmail.com or call 044-25580544. (Admin: set GOOGLE_SCRIPT_URL in js/config.js after deploying the Apps Script.)"
          );
          return;
        }

        if (!result.ok) {
          showFeedback(feedback, "error", result.error);
          return;
        }

        showFeedback(
          feedback,
          "success",
          "Thank you. Your enquiry has been received. Our team will contact you shortly."
        );
        form.reset();

        // Close home popup shortly after success
        const modalEl = form.closest(".modal");
        if (modalEl && window.bootstrap) {
          setTimeout(() => {
            const instance = bootstrap.Modal.getInstance(modalEl);
            if (instance) instance.hide();
          }, 1600);
        }
      } catch (err) {
        showFeedback(
          feedback,
          "error",
          "Network error while sending. Please try again, email infovajobs@gmail.com or call 044-25580544."
        );
      } finally {
        setSubmitting(form, false);
      }
    });
  }

  function openHomeEnquiryModal() {
    const modalEl = document.getElementById("enquiryModal");
    if (!modalEl || !window.bootstrap) return;
    const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
    modal.show();
  }

  function initHomeEnquiryPopup() {
    const modalEl = document.getElementById("enquiryModal");
    if (!modalEl) return;

    bindEnquiryForm(document.getElementById("enquiryPopupForm"));

    document.querySelectorAll("[data-open-enquiry]").forEach((el) => {
      el.addEventListener("click", (event) => {
        event.preventDefault();
        openHomeEnquiryModal();
      });
    });

    // Auto-open once per browser session on the home page
    try {
      if (!sessionStorage.getItem("va_enquiry_shown")) {
        setTimeout(() => {
          openHomeEnquiryModal();
          sessionStorage.setItem("va_enquiry_shown", "1");
        }, 2800);
      }
    } catch (_) {
      setTimeout(openHomeEnquiryModal, 2800);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEnquiryForm(document.getElementById("contactForm"));
    initHomeEnquiryPopup();
  });
})();
