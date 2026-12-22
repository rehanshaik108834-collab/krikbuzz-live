#!/bin/bash
# Read-only preflight. Do not output subscription IDs or access tokens.
set -euo pipefail
region=${1:-centralindia}
[[ $region =~ ^[a-z0-9]+$ ]]
sub=$(az account show --query id -o tsv)
[[ $sub =~ ^[0-9a-fA-F-]{36}$ ]]
url=https://management.azure.com/subscriptions/$sub
details=$(az rest --method get --url "$url?api-version=2022-12-01" -o json)
python3 -c '
import json,sys
data=json.load(sys.stdin)
policy=data.get("subscriptionPolicies",{})
if data.get("displayName")!="Azure for Students" or data.get("state")!="Enabled":
    sys.exit("Select the active Azure for Students subscription first.")
if policy.get("spendingLimit")!="On":
    sys.exit("Spending limit not confirmed On. Stop before provisioning.")
print("Azure for Students enabled with spending limit On.")
' <<< "$details"
echo "Region: $region. Check allowed locations, SKU restrictions and remaining credits separately."
az vm list-usage -l "$region" --subscription "$sub" --query "[?name.value=='cores' || contains(name.value,'BSFamily') || contains(name.value,'Bsv2Family')].[name.value,currentValue,limit]" -o table
az policy assignment list --subscription "$sub" --query "[].{Policy:displayName,Locations:parameters.listOfAllowedLocations.value}" -o json
