# Plan - Anonymous Abuse Reporting & Incentive System

Implement an anonymous animal abuse reporting system with AI-driven analysis, peer review, and a blockchain-inspired incentive system ("RescueCoin") redeemable for merchandise.

## User Interface

- **Anonymous Reporting Tab**: Add a new section to the report page for anonymous abuse reporting.
- **Incentive Dashboard**: Create a new `/rewards` route to view RescueCoin balance and redeemable merchandise.
- **Review Portal**: Add a peer-review interface for verified volunteers to validate abuse reports.
- **Branding**: Maintain the "Midnight Ops" aesthetic with high-contrast red accents.

## Database & Backend

- **Table `abuse_reports`**: Securely store anonymous reports with fields for location, media, AI analysis results, and review status.
- **Table `rescue_coins`**: Track coin transactions (earning/spending) for users.
- **Table `merchandise`**: List redeemable items with their coin costs.
- **AI Analysis**: Integrate Gemini 2.5 Flash to analyze report photos for signs of distress or abuse.
- **Blockchain Logic**: Implement a ledger-style transaction system in Supabase to track coin lineage.

## Technical Details

- **Anonymity**: Use session-based temporary identifiers for reporters to collect rewards without exposing PII.
- **AI Triage**: Reuse the existing `triageFromPhoto` logic but specialized for abuse detection.
- **RLS Hardening**: Ensure reporters cannot see other reports, while reviewers have scoped access.

## Review & Approve

'''Do not make any visual modifications. The phrases I write are commands to understand what I want, not to be written down. Understand their content well, then execute what is required.'''
                                        
                                            
                                            add anonymous animal abuse reporting system, with peer review and ai analysis on the backend with an incentive system for both reviewer and the reporter, like a blockchain, make a currency, and the currency can be then used to redeem merchandise.
