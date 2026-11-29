terraform {
  required_version = ">= 1.6.0"
  # Configure remote backend per environment before any collaborative/apply workflow.
  # backend "s3" {} / "gcs" {} / "azurerm" {} / etc. - intentionally omitted (no credentials).
}
