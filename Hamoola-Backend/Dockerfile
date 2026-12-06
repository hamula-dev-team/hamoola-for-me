# ==============================================================================
# Hamoola.API (.NET 10) Multi-Stage Dockerfile
# ==============================================================================

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS dev
WORKDIR /src

COPY Hamoola.slnx ./
COPY Backend/Hamoola.API/Hamoola.API.csproj Backend/Hamoola.API/
COPY Backend/BuildingBlocks/Hamoola.BuildingBlocks.csproj Backend/BuildingBlocks/
COPY Backend/Modules/Administration/Hamoola.Administration.csproj Backend/Modules/Administration/
COPY Backend/Modules/Communication/Hamoola.Communication.csproj Backend/Modules/Communication/
COPY Backend/Modules/DriverManagement/Hamoola.DriverManagement.csproj Backend/Modules/DriverManagement/
COPY Backend/Modules/Finance/Hamoola.Finance.csproj Backend/Modules/Finance/
COPY Backend/Modules/Identity/Hamoola.Identity.csproj Backend/Modules/Identity/
COPY Backend/Modules/MerchantManagement/Hamoola.MerchantManagement.csproj Backend/Modules/MerchantManagement/
COPY Backend/Modules/OffersAgreements/Hamoola.OffersAgreements.csproj Backend/Modules/OffersAgreements/
COPY Backend/Modules/Support/Hamoola.Support.csproj Backend/Modules/Support/
COPY Backend/Modules/TransportPartnerManagement/Hamoola.TransportPartnerManagement.csproj Backend/Modules/TransportPartnerManagement/
COPY Backend/Modules/TransportRequests/Hamoola.TransportRequests.csproj Backend/Modules/TransportRequests/
COPY Backend/Modules/TransportResources/Hamoola.TransportResources.csproj Backend/Modules/TransportResources/
COPY Backend/Modules/Trips/Hamoola.Trips.csproj Backend/Modules/Trips/
COPY Backend/Modules/UserManagement/Hamoola.UserManagement.csproj Backend/Modules/UserManagement/

RUN dotnet restore Backend/Hamoola.API/Hamoola.API.csproj

COPY Backend/ Backend/

EXPOSE 8080
ENTRYPOINT ["dotnet", "watch", "--project", "Backend/Hamoola.API/Hamoola.API.csproj", "--no-launch-profile", "run", "--urls", "http://0.0.0.0:8080"]

FROM dev AS publish
RUN dotnet publish Backend/Hamoola.API/Hamoola.API.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS prod
WORKDIR /app
COPY --from=publish /app/publish .
EXPOSE 8080
ENTRYPOINT ["dotnet", "Hamoola.API.dll"]
