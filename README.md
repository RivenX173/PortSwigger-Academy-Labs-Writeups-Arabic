<div align="center">

<h1>
  PortSwigger Web Security Academy — Complete Lab Walkthroughs (279/279)
  <br><br>
  <sup>حل جميع اللابات بالعربي مع خطوات الاستغلال وطرق ترقيع الثغرات</sup>
</h1>

[![PortSwigger Academy](https://img.shields.io/badge/PortSwigger%20Academy-279%2F279%20Completed-ff6633?style=for-the-badge&logo=burpsuite&logoColor=white)](https://portswigger.net/web-security)
[![Language](https://img.shields.io/badge/Language-Arabic%20(English%20Tech%20Terms%20%26%20Payloads)-blue?style=for-the-badge)](#)

</div>

A comprehensive, structured collection of detailed technical walkthroughs and remediation notes written in **Arabic** (retaining technical terms, HTTP requests, and payloads in **English**), covering **all 279 labs** available on the **PortSwigger Web Security Academy** at the time of publication.
<div align="center">
<br>

<a href="https://rivenx173.github.io/PortSwigger-Academy-Labs-Writeups-Arabic/">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/open-site-dark.svg">
    <source media="(prefers-color-scheme: light)" srcset=".github/assets/open-site-light.svg">
    <img src=".github/assets/open-site-light.svg" alt="افتح الموقع الكامل — rivenx173.github.io" width="600">
  </picture>
</a>
</div>

## Overview

This repository serves as both a personal knowledge base and a practical Arabic reference for the cybersecurity community across **Apprentice**, **Practitioner**, and **Expert** levels. Every lab note in this repository follows a consistent structure:

1. **Goal (`الهدف`):** Clear definition of the lab objective and attack scenario.
2. **Exploitation Steps (`خطوات الحل`):** Step-by-step methodology, HTTP requests/responses, payloads, and custom scripts used to solve the lab.
3. **Remediation (`ترقيع الثغرة`):** Practical mitigation strategies and security best practices to prevent the vulnerability in production environments.

---

## Repository Structure

All labs are organized into topic-based directories matching the official PortSwigger Academy curriculum:

```text
├── Access-control/
├── API-testing/
├── Authentication/
├── Business-logic-vulnerabilities/
├── Clickjacking-UI-redressing/
├── Cross-origin-resource-sharing-CORS/
├── Cross-site-request-forgery-CSRF/
├── Cross-site-scripting-XSS/
├── DOM-based-vulnerabilities/
├── Essential-skills/
├── File-upload-vulnerabilities/
├── GraphQL-API-vulnerabilities/
├── HTTP-Host-header-attacks/
├── HTTP-request-smuggling/
├── Information-disclosure-vulnerabilities/
├── Insecure-deserialization/
├── JWT-attacks/
├── MCP-server-vulnerabilities/
├── NoSQL-injection/
├── OAuth-authentication/
├── OS-command-injection/
├── Path-traversal/
├── Prototype-pollution/
├── Race-conditions/
├── Server-side-parameter-pollution/
├── Server-side-request-forgery-SSRF/
├── Server-side-template-injection-SSTI/
├── SQL-injection/
├── Web-cache-deception/
├── Web-cache-poisoning/
├── Web-LLM-attacks/
├── WebSockets/
└── XML-external-entity-XXE-injection/
```

 **Notes:**
* Although PortSwigger groups **Server-Side Parameter Pollution (SSPP)** under *API testing*, it is separated into its own standalone folder (`Server-side-parameter-pollution/`) for easier navigation.

## How to Use This Repository

- **Read It as a Website:** The same writeups are published as a browsable site with search, dark mode, and RTL layout → **<https://rivenx173.github.io/PortSwigger-Academy-Labs-Writeups-Arabic>**

- **Browse by Vulnerability:** Navigate into any topic folder above to view all labs under that category.

- **Direct Lab Access:** Each markdown file starts with a direct hyperlink to the corresponding lab on PortSwigger Academy so you can practice alongside the walkthrough.

- **Quick Search:** Use GitHub's repository search (`t` shortcut) to jump directly to any lab by name.

## Disclaimer & Notes

- **Lab Count Scope:** The total count of **279 labs** reflects the complete curriculum available on PortSwigger Web Security Academy at the time this repository was published and may increase as new labs are added in the future.

- **Educational Purpose Only:** All techniques, payloads, and exploits documented here are intended strictly for educational purposes and authorized security testing.

* **Remediation Disclaimer:** The remediation sections (`ترقيع الثغرة`) represent personal research and best-effort analysis rather than official PortSwigger solutions; therefore, technical inaccuracies or incomplete edge cases may exist. Additionally, while the steps are written in an imperative tone ("يجب..."), they are not necessarily meant to be implemented all at once, as several points represent alternative approaches or defense-in-depth layers, and applying even a subset of them may be sufficient depending on the application's architecture.

- **Typographical Note:** These notes were written organically while solving the labs as a personal study reference, so minor spelling or grammatical mistakes in Arabic or English are expected.

## Contact

You can connect with me on [X (Twitter)](https://x.com/RivenX173).

## License

- **Written Content & Lab Walkthroughs:** Licensed under the [Creative Commons Attribution-NonCommercial 4.0 International (CC BY-NC 4.0)](https://creativecommons.org/licenses/by-nc/4.0/) license. You are free to share and adapt the writeups for non-commercial purposes, provided appropriate credit is given.
- **Code, Scripts & Website Configuration:** Licensed under the [MIT License](https://opensource.org/licenses/MIT).

See the [LICENSE](LICENSE) file for the full text of both licenses.
