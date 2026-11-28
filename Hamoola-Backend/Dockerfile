# ==============================================================================
# Hamoola.API Multi-Stage Dockerfile (.NET 10 Modular Monolith)
# ==============================================================================

FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copy solution and project files first for optimal NuGet restore layer caching
COPY Hamoola.slnx ./
COPY Backend/BuildingBlocks/Hamoola.BuildingBlocks.csproj Backend/BuildingBlocks/
COPY Backend/Hamoola.API/Hamoola.API.csproj Backend/Hamoola.API/
COPY Backend/Modules/Administration/Hamoola.Administration.csproj Backend/Modules/Administration/
COPY Backend/Modules/Communication/Hamoola.Communication.csproj Backend/Modules/Communication/
COPY Backend/Modules/Finance/Hamoola.Finance.csproj Backend/Modules/Finance/
COPY Backend/Modules/Identity/Hamoola.Identity.csproj Backend/Modules/Identity/
COPY Backend/Modules/OffersAgreements/Hamoola.OffersAgreements.csproj Backend/Modules/OffersAgreements/
COPY Backend/Modules/Support/Hamoola.Support.csproj Backend/Modules/Support/
COPY Backend/Modules/TransportRequests/Hamoola.TransportRequests.csproj Backend/Modules/TransportRequests/
COPY Backend/Modules/TransportResources/Hamoola.TransportResources.csproj Backend/Modules/TransportResources/
COPY Backend/Modules/Trips/Hamoola.Trips.csproj Backend/Modules/Trips/
COPY Backend/Modules/UserManagement/Hamoola.UserManagement.csproj Backend/Modules/UserManagement/

RUN dotnet restore Backend/Hamoola.API/Hamoola.API.csproj

# Copy full Backend source and publish API
COPY Backend/ Backend/
RUN dotnet publish Backend/Hamoola.API/Hamoola.API.csproj -c Release -o /app/publish --no-restore

# ==============================================================================
# Runtime Stage (Non-root user + persistent storage directory)
# ==============================================================================
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app

# Prepare neutral container storage root with ownership for built-in non-root $APP_UID
RUN mkdir -p /app/storage/identity-documents/temp \
    && chown -R "$APP_UID:$APP_UID" /app/storage

COPY --from=build --chown="$APP_UID:$APP_UID" /app/publish ./

USER $APP_UID

ENV ASPNETCORE_URLS=http://+:8080 \
    Storage__RootPath=/app/storage/identity-documents

EXPOSE 8080

ENTRYPOINT ["dotnet", "Hamoola.API.dll"]
